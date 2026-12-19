# 🎥 Streamly — A Full-Stack YouTube Clone (Learning Project)

**Streamly** is a video streaming platform inspired by YouTube, built as a full-stack learning project to explore cloud storage, user authentication, video uploads, and UI state management. It allows users to upload videos, stream content, like/comment, and subscribe to other users' channels.

> ⚠️ This project is created for **educational purposes only**, not intended for production use.

---

## ☁️ Deployment on AWS (DevOps)

The app is deployed to AWS **fully automated, with no manual console clicks**: infrastructure as code, immutable server images, and CI/CD pipelines.

| Tool | Role |
|---|---|
| **Terraform** | All AWS infrastructure: VPC, NAT, ALB, Auto Scaling group, CloudFront, S3, IAM, SSM. Remote S3 state with locking, reusable modules |
| **Packer + Ansible** | "Golden" Ubuntu 24.04 server images (AMIs) with the API baked in. Ansible roles: hardening, Node.js, the app, systemd service |
| **Jenkins** | 4 pipelines (infra, backend, frontend, release), configured 100% as code (JCasC + Job DSL), running in Docker |
| **AWS SSM Parameter Store** | Runtime config and encrypted secrets. Nothing secret in git, in Terraform state or in build logs |

```mermaid
flowchart LR
  user([Browser]) -->|HTTPS| cf[CloudFront]
  cf -->|"/* (static app)"| s3web[(S3 web bucket<br/>private, OAC)]
  cf -->|"/api/* (never cached)"| alb[ALB<br/>public subnets]
  alb --> asg[Auto Scaling group 1-3<br/>Ubuntu, private subnets]
  asg -->|NAT| atlas[(MongoDB Atlas)]
  asg -->|VPC endpoint| s3media[(S3 media bucket)]
  user -. "pre-signed upload / stream" .-> s3media
```

- **Architecture and design decisions:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **How to deploy, operate and tear down:** [docs/RUNBOOK.md](docs/RUNBOOK.md)

---

## 🛠 Tech Stack

### 🌐 Frontend (`/client`)
- **React.js** (with Vite)
- **Redux Toolkit** + **redux-persist** for state management
- **Styled Components** for scoped styling
- **React Router DOM** for navigation
- **Firebase Auth** for Google sign-in
- **MUI icons**
- **Axios** for HTTP requests (one shared client in `src/api.js`)

### 🔧 Backend (`/server`)
- **Node.js (18+) + Express.js** REST API
- **MongoDB + Mongoose** for the database
- **JWT** in an httpOnly cookie for authentication & protected routes
- **AWS SDK v3** — pre-signed URLs for uploading to and streaming from S3
- **bcrypt**, **dotenv**, **cookie-parser**, **cors**

### ☁️ Cloud & Storage
- **AWS S3** — video & thumbnail files (uploaded straight from the browser with pre-signed URLs)
- **MongoDB Atlas** — metadata & user information

---

## 🔐 Features

- ✅ Sign up / sign in with email, or with Google (the server verifies Google's ID token)
- ✅ Upload & stream videos
- ✅ Like, dislike, comment, share and subscribe
- ✅ Feeds: random, trending, subscriptions, categories (by tag), search
- ✅ Library (your uploads) and watch history
- ✅ Light / dark mode
- ✅ Expired sessions sign you out automatically

---

## 📁 Project Structure

```
root
├── client              # React frontend
│   ├── .env            # VITE_API_KEY=   (must be in client/, not client/src/)
│   └── src
│       ├── api.js      # shared axios client (calls /api, proxied to the server)
│       ├── components
│       ├── pages
│       └── redux
├── server              # Express backend
│   ├── .env
│   ├── controllers
│   ├── middleware
│   ├── models
│   ├── routes
│   └── utils           # S3 client, Google token check, helpers
├── infra
│   ├── terraform       # bootstrap, ci (Jenkins IAM), modules/, envs/dev/{foundation,platform}
│   ├── packer          # golden AMI template
│   ├── ansible         # roles baked into the AMI
│   └── jenkins         # Jenkins controller + agent (Docker, JCasC)
├── jenkins             # the 4 Jenkinsfiles + their scripts
├── scripts             # one-off admin scripts (secrets into SSM)
├── docs                # architecture + runbook
└── README.md
```

#### `/client/.env`
```
VITE_API_KEY=<firebase web api key>
```

#### `/server/.env`
```
MONGO=<your_mongodb_connection_string>
PORT=5001
ACCESS_TOKEN_SECRET=<jwt_secret>
AWS_ACCESS_KEY_ID=<your_aws_key>
AWS_SECRET_ACCESS_KEY=<your_aws_secret>
AWS_REGION=<your_s3_region>
S3_BUCKET_NAME=<your_bucket_name>
FIREBASE_PROJECT_ID=<your_firebase_project_id>
CLIENT_URL=http://localhost:5173
```

Your S3 bucket needs a CORS rule that allows `PUT` and `GET` from `http://localhost:5173`, so the browser can upload and play files.

---

## ▶️ Running it

```
cd server
npm install
npm start          # nodemon, port 5001
```

```
cd client
npm install
npm run dev        # http://localhost:5173
```

The client calls `/api/...`; Vite proxies those requests to `http://localhost:5001` (see `client/vite.config.js`).

---

## 🧠 What I Learned
- Building a cloud-based media platform end-to-end
- Managing file uploads to AWS S3 with pre-signed URLs
- Implementing state management with Redux Toolkit
- Handling secure auth flows with JWT cookies and Google sign-in
- Designing responsive, dynamic UIs using React and styled-components

## 📬 Contact
Feel free to reach out if you have any feedback or questions!
alok.kumar.chauhann@gmail.com
