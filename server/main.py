from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from typing import List, Optional
from sqlalchemy.orm import Session
from datetime import timedelta
from openai import OpenAI
import os
import json
from dotenv import load_dotenv

from database import engine, get_db, Base
from models import User, Review, Issue as IssueModel, Suggestion as SuggestionModel
from auth import (
    get_password_hash,
    authenticate_user,
    create_access_token,
    get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    get_user_by_email,
    get_user_by_username
)

load_dotenv()

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Code Review AI API",
    description="AI-powered code review service with user authentication",
    version="2.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# OpenAI configuration
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class Issue(BaseModel):
    line: int
    severity: str
    type: str
    message: str

class CodeReviewRequest(BaseModel):
    code: str
    language: str
    review_type: str

class CodeReviewResponse(BaseModel):
    summary: str
    issues: List[Issue]
    suggestions: List[str]
    score: int

@app.get("/")
async def root():
    return {
        "message": "Code Review AI API is running",
        "version": "2.0.0",
        "features": ["Authentication", "Code Review", "Review History", "Database"],
        "endpoints": ["/api/auth/register", "/api/auth/login", "/api/review", "/api/history"]
    }

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "database": "connected"}

@app.post("/api/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate, db: Session = Depends(get_db)):
    """Register a new user."""
    if get_user_by_email(db, user_data.email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    
    if get_user_by_username(db, user_data.username):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username already taken")
    
    hashed_password = get_password_hash(user_data.password)
    db_user = User(username=user_data.username, email=user_data.email, hashed_password=hashed_password)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post("/api/auth/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Login and get access token."""
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(data={"sub": user.username}, expires_delta=access_token_expires)
    
    return {"access_token": access_token, "token_type": "bearer", "user": user}

@app.get("/api/auth/me", response_model=UserResponse)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user information."""
    return current_user

# ========== Code Review Endpoints ==========

@app.post("/api/review", response_model=CodeReviewResponse)
async def review_code(request: CodeReviewRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Analyze code and save review to database."""
    try:
        if not client.api_key:
            raise HTTPException(status_code=500, detail="OpenAI API key not configured")
        
        review_focus = {
            "bugs": "bugs and logical errors",
            "security": "security vulnerabilities and unsafe practices",
            "performance": "performance bottlenecks and optimization opportunities",
            "best-practices": "code style, best practices, and maintainability",
            "all": "bugs, security vulnerabilities, performance issues, and best practices"
        }.get(request.review_type, "all aspects")
        
        prompt = f"""You are an expert code reviewer. Analyze the following {request.language} code focusing on: {review_focus}.

Provide a comprehensive review in JSON format with:
1. A brief summary (2-3 sentences)
2. List of issues found with line numbers, severity, type, and detailed messages
3. Actionable suggestions for improvement
4. An overall quality score from 0-100

Code to review:
```{request.language}
{request.code}
```

IMPORTANT: Respond ONLY with valid JSON in this exact format:
{{
    "summary": "Brief overview of code quality and main findings",
    "issues": [
        {{"line": 5, "severity": "high", "type": "bug", "message": "Detailed description of the issue"}}
    ],
    "suggestions": ["Specific actionable suggestion 1", "Specific actionable suggestion 2"],
    "score": 85
}}

Severity levels: critical, high, medium, low
Issue types: bug, security, performance, style, best-practice
"""
        
        response = client.chat.completions.create(
            model="gpt-4-turbo-preview",
            messages=[
                {"role": "system", "content": "You are an expert code reviewer specializing in software quality, security, and best practices. Always respond with valid JSON only."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.3,
            response_format={"type": "json_object"}
        )
        
        result = json.loads(response.choices[0].message.content)
        
        # Save review to database
        db_review = Review(
            user_id=current_user.id,
            code_snippet=request.code,
            language=request.language,
            review_type=request.review_type,
            summary=result.get("summary", "Analysis completed"),
            score=min(100, max(0, result.get("score", 50)))
        )
        db.add(db_review)
        db.commit()
        db.refresh(db_review)
        
        # Save issues
        for issue_data in result.get("issues", []):
            db_issue = IssueModel(
                review_id=db_review.id,
                line=issue_data.get("line", 0),
                severity=issue_data.get("severity", "medium"),
                type=issue_data.get("type", "general"),
                message=issue_data.get("message", "")
            )
            db.add(db_issue)
        
        # Save suggestions
        for suggestion_text in result.get("suggestions", []):
            db_suggestion = SuggestionModel(review_id=db_review.id, suggestion=suggestion_text)
            db.add(db_suggestion)
        
        db.commit()
        
        return CodeReviewResponse(
            summary=result.get("summary", "Analysis completed"),
            issues=[Issue(**issue) for issue in result.get("issues", [])],
            suggestions=result.get("suggestions", []),
            score=min(100, max(0, result.get("score", 50)))
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/api/history")
async def get_review_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db), limit: int = 50):
    """Get user's review history."""
    reviews = db.query(Review).filter(Review.user_id == current_user.id).order_by(Review.created_at.desc()).limit(limit).all()
    
    history = []
    for review in reviews:
        history.append({
            "id": review.id,
            "code_snippet": review.code_snippet[:100] + "..." if len(review.code_snippet) > 100 else review.code_snippet,
            "language": review.language,
            "review_type": review.review_type,
            "score": review.score,
            "created_at": review.created_at.isoformat(),
            "issues_count": len(review.issues)
        })
    
    return history

@app.get("/api/history/{review_id}")
async def get_review_detail(review_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get detailed review by ID."""
    review = db.query(Review).filter(Review.id == review_id, Review.user_id == current_user.id).first()
    
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    
    return {
        "id": review.id,
        "code_snippet": review.code_snippet,
        "language": review.language,
        "review_type": review.review_type,
        "summary": review.summary,
        "score": review.score,
        "created_at": review.created_at.isoformat(),
        "issues": [{"line": issue.line, "severity": issue.severity, "type": issue.type, "message": issue.message} for issue in review.issues],
        "suggestions": [s.suggestion for s in review.suggestions]
    }

@app.delete("/api/history/{review_id}")
async def delete_review(review_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Delete a review."""
    review = db.query(Review).filter(Review.id == review_id, Review.user_id == current_user.id).first()
    
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    
    db.delete(review)
    db.commit()
    
    return {"message": "Review deleted successfully"}

# ========== Statistics Endpoint ==========

@app.get("/api/stats")
async def get_user_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get user statistics."""
    total_reviews = db.query(Review).filter(Review.user_id == current_user.id).count()
    
    if total_reviews == 0:
        return {"total_reviews": 0, "average_score": 0, "total_issues": 0}
    
    reviews = db.query(Review).filter(Review.user_id == current_user.id).all()
    avg_score = sum(r.score for r in reviews) / total_reviews
    total_issues = sum(len(r.issues) for r in reviews)
    
    return {"total_reviews": total_reviews, "average_score": round(avg_score, 1), "total_issues": total_issues}
