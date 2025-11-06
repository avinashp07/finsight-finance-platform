# Contributing to FinSight

First off, thank you for considering contributing to FinSight! It's people like you that make FinSight such a great tool.

## Code of Conduct

This project and everyone participating in it is governed by our Code of Conduct. By participating, you are expected to uphold this code.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check the existing issues as you might find out that you don't need to create one. When you are creating a bug report, please include as many details as possible using our bug report template.

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. Create an issue using the feature request template and provide the following information:

- Use a clear and descriptive title
- Provide a step-by-step description of the suggested enhancement
- Provide specific examples to demonstrate the steps
- Describe the current behavior and explain which behavior you expected to see instead
- Explain why this enhancement would be useful

### Pull Requests

1. Fork the repo and create your branch from `main`
2. If you've added code that should be tested, add tests
3. If you've changed APIs, update the documentation
4. Ensure the test suite passes
5. Make sure your code lints
6. Issue that pull request!

## Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/finsight-finance-platform.git
   cd finsight-finance-platform
   ```

2. **Install dependencies**
   ```bash
   # Backend
   cd backend
   npm install
   
   # Frontend
   cd ../frontend
   npm install
   ```

3. **Set up environment variables**
   - Copy `.env.example` to `.env` in both backend and frontend directories
   - Fill in your API keys

4. **Run the development servers**
   ```bash
   # Backend (from backend directory)
   npm run dev
   
   # Frontend (from frontend directory)
   npm start
   ```

## Coding Style

### JavaScript/TypeScript

- Use ES6+ features
- Use TypeScript for type safety where possible
- Follow the existing code style
- Use meaningful variable and function names
- Add comments for complex logic

### Git Commit Messages

- Use the present tense ("Add feature" not "Added feature")
- Use the imperative mood ("Move cursor to..." not "Moves cursor to...")
- Limit the first line to 72 characters or less
- Reference issues and pull requests liberally after the first line

### Examples:

```
feat: Add WebSocket reconnection logic
fix: Resolve memory leak in news cache
docs: Update API documentation for insights endpoint
style: Format code with prettier
refactor: Simplify broadcast logic
test: Add tests for WebSocket handlers
chore: Update dependencies
```

## Project Structure

```
finsight-finance-platform/
├── backend/           # Express server
│   ├── server.js     # Main server file
│   └── package.json  # Backend dependencies
├── frontend/         # React application
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── services/      # Services (WebSocket, API)
│   │   └── types/         # TypeScript types
│   └── package.json  # Frontend dependencies
└── README.md
```

## Testing

- Write tests for new features
- Ensure all tests pass before submitting PR
- Aim for high test coverage

## Documentation

- Update README.md if you change functionality
- Add JSDoc comments to functions
- Update API documentation if you modify endpoints

## Questions?

Feel free to open an issue with your question or reach out to the maintainers.

## Recognition

Contributors will be recognized in our README.md file. Thank you for your contributions! 🎉

