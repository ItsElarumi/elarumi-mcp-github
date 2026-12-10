# Security Policy

## Supported versions

The latest release on the default branch is supported.

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability. Use GitHub's private vulnerability reporting feature for this repository, or contact the repository maintainer through a verified private channel.

Please include a description, impact, reproduction steps, and any suggested mitigation. Do not include live credentials or personal data.

## Security boundaries

This connector is intentionally read-only. Its registered tools call GitHub endpoints using HTTP GET only. Do not add write operations without a separate security review and a clearly versioned opt-in design.

Never commit tokens, private keys, or environment files. Use the smallest available GitHub token permissions and restrict fine-grained tokens to selected repositories.
