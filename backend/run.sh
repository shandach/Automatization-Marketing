#!/bin/bash
# Run script for Marketing Autoposting System Backend

set -e

echo "🚀 Starting Marketing Autoposting System..."

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
echo "📦 Installing dependencies..."
pip install -r requirements.txt --quiet

# Check if PostgreSQL database exists
echo "🗄️ Checking database..."
if ! psql -lqt 2>/dev/null | cut -d \| -f 1 | grep -qw marketing_db; then
    echo "Creating database marketing_db..."
    createdb marketing_db 2>/dev/null || echo "Database may already exist or requires manual creation"
fi

# Run migrations
echo "🔄 Running migrations..."
alembic upgrade head

# Seed database
echo "🌱 Seeding database..."
python -m app.seed

# Start server
echo "🌐 Starting server..."
echo "API docs available at: http://localhost:8000/api/docs"
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
