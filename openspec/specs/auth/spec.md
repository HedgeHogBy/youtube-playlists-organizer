# Auth Specification

## Purpose

Provides secure YouTube OAuth 2.0 authentication, session management, CSRF protection, and token lifecycle handling across frontend and backend services.

## Requirements

### Requirement: 1.1 Initiate YouTube OAuth Authorization

The system SHALL provide an interface allowing users to initiate the YouTube OAuth 2.0 authorization flow using minimum required scopes (`https://www.googleapis.com/auth/youtube.readonly` and `https://www.googleapis.com/auth/youtube`).

#### Scenario: User clicks connect with YouTube

- **GIVEN** an unauthenticated user on the landing page
- **WHEN** the user clicks the "Connect with YouTube" button
- **THEN** the system SHALL redirect the user to Google's OAuth consent screen with the configured client ID and scopes
- **AND** the system SHALL include a cryptographically secure random `state` parameter to protect against CSRF attacks.

### Requirement: 1.2 Validate OAuth Callback and Exchange Tokens

The system SHALL validate incoming OAuth callback requests, verify the `state` parameter, and exchange authorization codes for access and refresh tokens.

#### Scenario: Valid authorization callback

- **GIVEN** a user returning from the Google OAuth consent screen with a valid authorization code and matching `state`
- **WHEN** the callback endpoint processes the request
- **THEN** the backend SHALL exchange the authorization code for an `accessToken`, `refreshToken`, and expiration timestamp
- **AND** the system SHALL store the user profile and tokens securely in the database
- **AND** the system SHALL issue an encrypted HTTP-only session cookie to the client.

#### Scenario: Invalid state parameter (CSRF detected)

- **GIVEN** an incoming callback where the `state` parameter does not match the stored session state
- **WHEN** the callback endpoint processes the request
- **THEN** the system SHALL reject the request with an authentication error
- **AND** the user SHALL be redirected to the landing page with an error notification.

### Requirement: 1.3 Automatic Token Refresh

The system SHALL detect expired access tokens and automatically refresh them using the stored refresh token without interrupting the user's workflow.

#### Scenario: Access token expiration during API request

- **GIVEN** an authenticated user whose access token has expired
- **WHEN** an API request is made that requires YouTube API access
- **THEN** the backend SHALL use the refresh token to request a new access token from Google
- **AND** the system SHALL update the session with the new token and continue the requested operation.

### Requirement: 1.4 Account Disconnection and Token Revocation

The system SHALL allow users to disconnect their YouTube account, revoking active tokens and clearing session state.

#### Scenario: User disconnects account

- **GIVEN** an authenticated user with an active session
- **WHEN** the user selects "Disconnect Account" from the user menu
- **THEN** the system SHALL send a revocation request to Google's token endpoint
- **AND** the backend SHALL remove the stored tokens from the database
- **AND** the client session cookie SHALL be cleared
- **AND** the user SHALL be redirected to the landing page.

### Requirement: 1.5 Session Expiration Error Handling

When both access and refresh tokens become invalid or revoked by the user externally, the system SHALL surface a clean session expiration error prompting re-authentication.

#### Scenario: Revoked grant handling

- **GIVEN** a user who revoked application permissions in their Google Account settings
- **WHEN** an API call fails with token invalidation
- **THEN** the system SHALL return an `AUTH_EXPIRED` or `AUTH_REVOKED` error code
- **AND** the frontend SHALL prompt the user to re-connect their YouTube account.
