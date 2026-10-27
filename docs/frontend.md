# General Frontend Engineering Guidelines

This document defines reusable frontend principles. It does not prescribe a framework, folder structure, rendering model, state-management library, styling system, or API architecture. Follow the current project's system design and conventions for those choices.

## 1. Understand the Design Before Implementing

- Read the project's system design, UI/UX guidance, component conventions, and relevant existing code before making changes.
- Respect the project's defined boundaries between presentation, state, domain logic, and data access.
- Use the project's established component, routing, styling, and data-fetching patterns.
- Do not introduce a new architecture, library, global abstraction, or state-management approach without a clear need.
- Keep changes focused and consistent with the existing design.

## 2. API and Data Handling

- Use the project's designated API client or data-access layer when one exists.
- Treat data received from APIs, browser storage, URLs, and user input as untrusted.
- Handle loading, success, empty, and failure states where relevant.
- Check for failed responses and unexpected or missing data instead of assuming every response is valid.
- Keep request and response handling consistent with the API contract defined by the project.
- Avoid exposing internal implementation details or sensitive server responses in the UI.
- Do not put private credentials, privileged API keys, or server-only secrets in browser-delivered code or configuration.
- Treat any configuration intended for public/client use as public, regardless of the variable name.
- Do not assume values supplied by the client—such as user identity, role, ownership, price, or permission—are trustworthy.

## 3. Input and Browser Security

- Validate input in the UI to improve usability, but do not treat client-side validation as a security boundary.
- Prefer framework-provided escaping and safe rendering mechanisms.
- Avoid inserting untrusted content as executable HTML or code. If HTML rendering is necessary, use a reviewed sanitization approach appropriate to the context.
- Validate untrusted navigation targets and avoid unsafe URL schemes.
- Do not store sensitive credentials or session material in browser storage without an explicit security assessment and an approved project pattern.
- Never rely on hidden controls, disabled buttons, or client-side route checks to enforce authorization.

## 4. Authentication and Sensitive Data

- Follow the project's established authentication and session design.
- Do not create a custom authentication or cryptography scheme.
- Avoid placing sensitive personal data or credentials in URLs, browser logs, analytics, or user-visible error messages.
- Handle expired sessions and permission changes according to the project's design.
- Request only the browser capabilities and user data that the feature needs.

## 5. Accessibility and User Experience

- Prefer semantic controls and meaningful accessible names.
- Ensure interactive functionality is usable with a keyboard and has visible focus indication.
- Associate form controls with labels and provide understandable validation feedback.
- Do not rely on color alone to communicate meaning.
- Provide appropriate alternative text for meaningful images; use empty alternative text for decorative images where appropriate.
- Preserve responsive behavior and respect reduced-motion preferences when adding animation.
- Communicate progress, success, and failure for actions where users need that feedback.

## 6. Dependencies and Verification

- Prefer existing dependencies and platform capabilities when they meet the requirement.
- Evaluate compatibility, maintenance, security, and bundle/runtime impact before adding a dependency.
- Test important UI states and interactions using the project's available test approach.
- Run relevant checks defined by the project and report any checks that were not run.
