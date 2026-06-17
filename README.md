# Cascado

Cascado is a premium, high-fidelity timeline and Gantt chart web application built with **Next.js** and styled with modern, high-performance vanilla CSS. It features a sleek glassmorphic interface, smooth micro-animations, and comprehensive management features for planning complex projects.

Deployed live on [Vercel](https://vercel.com).

---

## ✨ Features

- **Interactive Gantt Timeline**: Seamless drag-and-drop adjustment for shifting and resizing task bars in real-time.
- **Swimlanes & Milestones**: Organize tasks into logical groups (swimlanes) and mark critical target dates (milestones).
- **Auto-Calculated Dependencies**: Automatically trace relationships between tasks. Supports both organic curved and structured right-angled connection lines.
- **Critical Path Analysis**: Instantly highlights the sequence of dependent tasks that determine the minimum duration of the project.
- **Smart Weekend Handling**: Toggle weekends on/off. When weekends are hidden, working days are automatically forced, allowing tasks to span across weekends seamlessly.
- **Customizable Appearance**:
  - Support for multiple themes including **Sleek** (vibrant glassmorphic dark mode) and **Poppy** (playful high-contrast mode).
  - Multiple task bar shapes (Rounded, Pill, Sharp), bar heights, and label positions (Inside, Left, Right).
- **Pre-configured Templates**: Instantly spin up timelines from pre-built models:
  - Product Release Timeline
  - Strategic Roadmap
  - Marketing Campaign
- **Zero-Config Persistence**: Built entirely on browser `localStorage`—no complex databases or backend setup required.

---

## 🚀 Getting Started

### Prerequisites

Ensure you have **Node.js** (v18.x or later) installed.

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/rockmx/Cascado-a-timeline-app.git
   cd Cascado-a-timeline-app
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Open in the browser:**
   Open [http://localhost:3000](http://localhost:3000) to see the application running.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js](https://nextjs.org) (App Router)
- **Styling**: Vanilla CSS (with modern CSS variables for theme engines)
- **State & Data**: React hooks and local persistence via `localStorage`
- **Deployment**: [Vercel](https://vercel.com)

---

## 📦 Building and Deployment

To generate a production-ready optimized build:
```bash
npm run build
```

You can run the built bundle locally using:
```bash
npm run start
```

---

## 🤖 AI Assistant Configuration

This repository includes system configuration files designed for AI coding assistants:
- **`AGENTS.md`**: Contains framework context and version-specific constraints to help AI agents navigate API standards and structure.
- **`CLAUDE.md`**: Outlines guidelines, command definitions, and project coding style rules for development agents.

