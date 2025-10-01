# AI-Powered Code Review Assistant

An intelligent code review tool that uses AI to analyze code for bugs, security vulnerabilities, performance issues, and best practices with user authentication and database persistence.

## Features

- AI-powered code analysis using GPT-4
- Bug detection and security vulnerability scanning
- Performance optimization suggestions
- Best practices recommendations
- Support for 7+ programming languages
- User authentication with JWT tokens
- Database persistence for review history
- User statistics and review tracking
- Docker support for easy deployment

## Tech Stack

**Frontend:**

- Next.js 14 with TypeScript
- Tailwind CSS
- Monaco Editor
- Axios

**Backend:**

- FastAPI (Python)
- OpenAI GPT-4 API
- SQLAlchemy ORM
- PostgreSQL/SQLite
- JWT Authentication

## Quick Start

### Prerequisites

- Node.js 18+
- Python 3.11+
- OpenAI API key

### Installation

1. Clone the repository:

```bash
git clone <your-repo-url>
cd code-review-ai
```

2. Install dependencies:

```bash
npm install
cd server && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt
cd ..
```

3. Configure environment:

```bash
cd server
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY
```

4. Start servers:

```bash
npm run dev
```

Access the application at http://localhost:3000

## Project Structure

```
code-review-ai/
├── client/               # Next.js frontend
│   ├── src/
│   │   ├── app/         # Pages (login, register, home, history)
│   │   └── contexts/    # Auth context
│   └── package.json
├── server/              # FastAPI backend
│   ├── main.py         # API routes
│   ├── auth.py         # Authentication
│   ├── models.py       # Database models
│   ├── database.py     # Database config
│   └── requirements.txt
└── package.json        # Root workspace
```

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get JWT token
- `GET /api/auth/me` - Get current user info

### Code Review

- `POST /api/review` - Submit code for review
- `GET /api/history` - Get review history
- `GET /api/stats` - Get user statistics

## Docker Deployment

```bash
docker-compose up -d
```

## Development

**Frontend:**

```bash
cd client && npm run dev
```

**Backend:**

```bash
cd server
source venv/bin/activate
uvicorn main:app --reload
```

## License

MIT License
