# Springboot AI Module Test

Springboot AI Module Test is a Spring Boot module-test skill pack for AI coding agents.

It turns AI-generated tests from one-off JUnit code into reviewable YAML test assets, generated through a structured workflow: analyze, wire, generate, metadata, execute, report, and feed failures back into test gaps.

This repository is organized as an open-source delivery package:

- `starter-kit/skills/`: the skill pack users copy or map into an AI agent workspace.
- `docs/`: user-facing documentation and reference material.
- `examples/`: runnable or inspectable demo projects.
- `schemas/`: validation schemas for generated module-test assets.
- `tools/`: install, doctor, and validation utilities.
- `project-design/`: local development process artifacts, intentionally ignored by Git.

The project is not a replacement for JUnit, Testcontainers, WireMock, Karate, or BDD frameworks. It is a local-first AI workflow guardrail for producing reviewable Spring Boot module-test assets, with skills kept in a tool-neutral layout.
