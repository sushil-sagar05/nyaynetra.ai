# Nyaynetra.ai

Nyaynetra.ai is a full-stack LegalTech repository for AI-assisted legal document analysis, combining a modern web frontend, a TypeScript backend, and a Python-based ML service.

## Repository Structure

- `Frontend/`
  - Next.js 16 application with React 19
  - User-facing interface for authentication, document upload, saved history, and analysis views
  - Uses Tailwind CSS and shadcn/ui-inspired components

- `Backend/`
  - Express.js API written in TypeScript
  - Auth, document storage, settings, analysis orchestration, and rate limiting
  - Stores user and document metadata in MongoDB
  - Uses Cloudinary for file hosting
  - Provides guest and authenticated analysis paths

- `nyaynetra-ml-service/`
  - Dockerized FastAPI service for legal NLP, summarization, clause tagging, and risk detection
  - Runs document processing, PDF extraction, vector embedding and retrieval
  - Deployed as a Docker container on Hugging Face Spaces
  - Integrates with Pinecone, Gemini, and Hugging Face model tooling

## What Nyaynetra.ai Does

- Upload legal documents in supported formats (`pdf`, `docx`, `jpg`, `jpeg`, `png`)
- Compute a file hash to deduplicate repeated uploads
- Store documents in Cloudinary with temporary expiry for guest uploads
- Analyze documents using external AI endpoints
- Return:
  - document summary
  - clause tagging
  - risky terms detection
  - chat-ready document retrieval metadata
- Support guest workflows and authenticated user workflows
- Persist analysis and saved documents for registered users
- Stream chat responses over an SSE endpoint for interactive document Q/A

## Core Features

- Authentication: register, login, logout, profile retrieval, password updates, account deletion
- Document upload and management
- Document analysis orchestration with caching and deduplication
- Guest upload and guest analysis support
- Saved documents and user-specific saved-document management
- Settings API for user preferences and auto-save behavior
- Scheduled cleanup tasks for expired guest uploads and inactive accounts
- ML service support for PDF extraction, semantic search, and model-backed Q/A

## Local Development

### Backend

1. Open a terminal and navigate to the backend folder:

```bash
cd Backend
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file with values for:

```env
MONGO_URL=
FRONTEND_URL=http://localhost:3000
PORT=8080
JWT_Secret=
REFRESH_TOKEN_SECRET=
CLOUD_NAME=
API_KEY=
API_SECRET=
HF_SPACE_URL=
HF_TOKEN=
```

4. Start the backend server:

```bash
npm run dev
```

### Frontend

1. Open a terminal and navigate to the frontend folder:

```bash
cd Frontend
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file with values for:

```env
NEXT_PUBLIC_Backend_Url=http://localhost:8080
NEXT_PUBLIC_Frontend_Url=http://localhost:3000
```

4. Start the frontend server:

```bash
npm run dev
```

### ML Service

1. Open a terminal and navigate to the ML service folder:

```bash
cd nyaynetra-ml-service
```

2. Create and activate a Python virtual environment.
3. Install Python dependencies:

```bash
pip install -r requirements.txt
```

4. Provide environment variables for the ML service, for example:

```env
GEMINI_API_KEY=
PINECONE_API_KEY=
```

5. Run the service locally (optional):

```bash
uvicorn main:app --host 0.0.0.0 --port 7860
```

The ML service is deployed as a dockerized FastAPI container on Hugging Face Spaces. The `Dockerfile` in `nyaynetra-ml-service/` can be used for local container builds or custom deployments.

## Environment Variables

### Backend

- `MONGO_URL` — MongoDB connection string
- `FRONTEND_URL` — frontend origin for CORS
- `PORT` — backend server port
- `JWT_Secret` — JWT signing secret
- `REFRESH_TOKEN_SECRET` — refresh token signing secret
- `CLOUD_NAME` — Cloudinary cloud name
- `API_KEY` — Cloudinary API key
- `API_SECRET` — Cloudinary API secret
- `HF_SPACE_URL` — the Hugging Face Space endpoint for document analysis
- `HF_TOKEN` — token for secure HF Space access if required

### Frontend

- `NEXT_PUBLIC_Backend_Url` — base URL for backend API calls
- `NEXT_PUBLIC_Frontend_Url` — frontend application URL

### ML Service

- `GEMINI_API_KEY` — Google Gemini API key for LLM generation
- `PINECONE_API_KEY` — Pinecone API key for vector storage

## API Endpoints

### Authentication and user management

- `POST /user/register`
- `POST /user/login`
- `GET /user/profile`
- `POST /user/logout`
- `PATCH /user/update-fullname`
- `PATCH /user/update-email`
- `PATCH /user/update-username`
- `POST /user/update-password`
- `POST /user/delete-account`
- `POST /user/refresh-token`

### Document management

- `POST /document/upload` — authenticated upload
- `POST /guest/document/upload` — guest upload
- `GET /document/get-documents` — list authenticated user documents
- `GET /document/get-documents/:id` — get a specific document
- `DELETE /document/get-documents/:id` — delete a document

### Document analysis

- `GET /analyze/analysis/:documentId` — trigger or retrieve analysis for a document
- `POST /analyze/get-analyzed-document/:documentId` — fetch saved analysis
- `POST /analyze/chat-stream/:documentId` — stream chat responses for an analyzed document
- `GET /guest/analyze/analysis/:documentId` — guest analysis endpoint

### User settings

- `GET /settings/get-settings`
- `PATCH /settings/update-settings`
- `PATCH /settings/reset-setting`

## Notes

- Do not commit `.env` files or secret keys to source control.
- The backend is designed to coordinate with the AI service layer rather than implementing NLP pipelines directly.
- The ML service is hosted as a Dockerized FastAPI container on Hugging Face Spaces and is invoked through `HF_SPACE_URL`.
- Guest document uploads expire more quickly than authenticated uploads.

## Contribution

If you want to help improve Nyaynetra.ai, the main opportunities are:

- AI analysis and legal NLP quality
- Frontend user experience and onboarding flows
- Backend reliability, caching, and security
- Deployment and infrastructure hardening

## Disclaimer

This repository is a development project for legal document analysis and is not legal advice.
