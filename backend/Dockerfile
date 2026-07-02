# Use official Python base image
FROM python:3.10-slim

# Set environment variables
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    U2NET_HOME=/root/.u2net

# Set working directory
WORKDIR /workspace

# Install system dependencies (needed for image processing/Pillow)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Copy and install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Pre-download the standard u2net model to avoid slow first request startup in production
# This script initializes rembg session which triggers downloading u2net model to $U2NET_HOME
RUN python -c "from rembg import new_session; new_session('u2net')"

# Copy backend application code
COPY . .

# Expose port
EXPOSE 8000

# Command to run application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
