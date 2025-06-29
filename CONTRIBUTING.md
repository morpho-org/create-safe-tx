# Contributing to create-safe-tx

Thank you for your interest in contributing to create-safe-tx! This document provides guidelines and information for contributors.

## Development Setup

### Prerequisites

- Node.js >= 18
- Yarn package manager

### Installation

1. Fork and clone the repository:
```bash
git clone https://github.com/your-username/create-safe-tx.git
cd create-safe-tx
```

2. Install dependencies:
```bash
yarn install
```

3. Build the project:
```bash
yarn build
```

## Development Workflow

### Making Changes

1. Create a new branch from `main`:
```bash
git checkout -b feature/your-feature-name
```

2. Make your changes and ensure they follow the project's coding standards.

3. Build and test your changes:
```bash
yarn build
yarn typecheck
yarn test:run
```

4. Commit your changes following the [Conventional Commits](https://www.conventionalcommits.org/) specification:
```bash
git commit -m "feat: add new feature description"
```

### Available Scripts

- `yarn build` - Build the TypeScript project
- `yarn typecheck` - Run TypeScript type checking
- `yarn cli` - Run the CLI locally during development
- `yarn test` - Run tests in watch mode
- `yarn test:run` - Run tests once
- `yarn coverage` - Run tests with coverage report

## Code Standards

### Code Style

- The project uses Prettier for code formatting
- Code is automatically formatted on commit via lint-staged
- Configuration is defined in `package.json`

### TypeScript

- All code must be properly typed
- Run `yarn typecheck` to verify types
- Use strict TypeScript configuration

### Testing

- The project uses Vitest for testing
- Write unit tests for utility functions
- Write integration tests for main functionality
- All tests must pass before submitting a PR
- Run `yarn test:run` to execute all tests
- Use `yarn coverage` to check test coverage

#### Test Structure

- Test files are located in the `test/` directory
- Use descriptive test names that explain what is being tested
- Mock external dependencies (like `@inquirer/prompts` and `child_process`)
- Test both success and error cases where applicable

### Commit Messages

This project follows [Conventional Commits](https://www.conventionalcommits.org/) specification:

- `feat:` - New features
- `fix:` - Bug fixes
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting, etc.)
- `refactor:` - Code refactoring
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks

Examples:
```
feat: add support for custom gas limits
fix: resolve transaction encoding issue
docs: update README with new examples
```

## Pull Request Process

1. Ensure your code follows the project's standards and passes all checks
2. Update documentation if needed
3. Fill out the pull request template completely
4. Ensure your PR passes the automated checks:
   - [ ] Code is up-to-date with the `main` branch
   - [ ] TypeScript compilation passes
   - [ ] All tests pass (`yarn test:run`)
   - [ ] Follows conventional commit specification
   - [ ] Documentation is updated if needed

### Pull Request Checklist

Before submitting your pull request, please verify:

- [ ] Code builds successfully (`yarn build`)
- [ ] TypeScript checks pass (`yarn typecheck`)
- [ ] All tests pass (`yarn test:run`)
- [ ] Test coverage is maintained or improved (`yarn coverage`)
- [ ] Commit messages follow conventional commit format
- [ ] Changes are documented appropriately
- [ ] PR description clearly explains the changes

## Issue Reporting

When reporting issues, please use the provided issue templates:

- **Bug Report**: For reporting bugs or unexpected behavior
- **Feature Request**: For suggesting new features or enhancements

Please provide as much detail as possible, including:
- Steps to reproduce
- Expected vs actual behavior
- Environment details (Node.js version, OS, etc.)
- Relevant error messages or logs

## Code of Conduct

Please be respectful and constructive in all interactions. We want to maintain a welcoming environment for all contributors.

## Questions?

If you have questions about contributing, please:
1. Check existing issues and discussions
2. Open a new issue with the question label
3. Reach out to the maintainers

## License

By contributing to this project, you agree that your contributions will be licensed under the MIT License.