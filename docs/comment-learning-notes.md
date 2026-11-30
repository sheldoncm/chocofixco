
# Assessment learning notes

### `api/routes/adminAuthRouter.js`

LEARNING NOTE: ADMINISTRATOR AUTHENTICATION
Administrators are provisioned privately.
No public registration or Google SSO exists here.

### `api/routes/adminUserRouter.js`

LEARNING NOTE: REST APIs and parameterised SQL.
Return account information without exposing credentials.

### `api/routes/authRouter.js`

LEARNING NOTE: REST API AND AUTHENTICATION
POST creates accounts and authentication sessions.
GET retrieves the authenticated user's information.
PUT updates existing account information.
Parameterised SQL protects against SQL injection.

### `api/routes/authRouter.js`

LEARNING NOTE: THIRD-PARTY AUTHENTICATION
Google verifies identity; our backend verifies the ID token.
The nonce binds the Google response to this browser.
Our application still controls roles and session creation.

### `api/routes/customerRouter.js`

LEARNING NOTE: REST API AND DATA OWNERSHIP
The authenticated session determines customer identity.
SQL WHERE clauses restrict access to owned records.
The browser cannot select another customer's identity.

### `api/routes/orderManagementRouter.js`

------------------------------------------------------------
UPDATE ORDER STATUS

LEARNING NOTE: DATABASE TRANSACTIONS

BEGIN TRANSACTION starts a protected group of SQL changes.
SELECT ... FOR UPDATE locks the order during modification.
COMMIT makes the changes permanent.
ROLLBACK reverses them if an error occurs.

If an order becomes Cancelled, stock is restored.
The old status is checked under a lock, preventing the
same cancellation from restoring stock more than once.
------------------------------------------------------------

### `api/routes/orderRouter.js`

LEARNING NOTE:
Never trust the browser's displayed price or delivery fee.
The server validates the selected fulfilment method.
LEARNING NOTE: SERVER-SIDE VALIDATION
Never silently assume Self Collection when a customer
has not submitted a valid fulfilment method.
Both Collection and Delivery must be explicitly selected.

### `api/routes/reactAiRouter.js`

LEARNING NOTE: RESOURCE PROTECTION
Local models are computationally expensive.
Bound request frequency and simultaneous execution.

### `api/routes/reactManagementRouter.js`

FF02: Create, Read, Update and Delete.
FF04: RESTful API for the React SPA.
Existing Module 8 validation and SQL rules retained.

### `api/routes/reactManagementRouter.js`

FF04: REST API error handling.

### `api/routes/reactOrderManagementRouter.js`

------------------------------------------------------------
UPDATE ORDER STATUS

LEARNING NOTE: DATABASE TRANSACTIONS

BEGIN TRANSACTION starts a protected group of SQL changes.
SELECT ... FOR UPDATE locks the order during modification.
COMMIT makes the changes permanent.
ROLLBACK reverses them if an error occurs.

If an order becomes Cancelled, stock is restored.
The old status is checked under a lock, preventing the
same cancellation from restoring stock more than once.
------------------------------------------------------------

### `api/routes/reactOrderRouter.js`

LEARNING NOTE: SERVER-SIDE ACCESS CONTROL
Only authenticated customers may submit orders.

### `api/routes/reactOrderRouter.js`

LEARNING NOTE:
Never trust the browser's displayed price or delivery fee.
The server validates the selected fulfilment method.
LEARNING NOTE: SERVER-SIDE VALIDATION
Never silently assume Self Collection when a customer
has not submitted a valid fulfilment method.
Both Collection and Delivery must be explicitly selected.

### `api/routes/reactProductRouter.js`

============================================================
CHOCOFIXCO - REACT PRODUCT REST API

FF02: CRUD operations
FF04: Single Page Applications and REST API integration

LEARNING NOTES:
Express handles HTTP requests.
MariaDB stores persistent application data.
REST endpoints return JSON instead of rendered EJS pages.
React retrieves this JSON using Axios.

GET    = Read
POST   = Create
PUT    = Update
DELETE = Delete
============================================================

### `api/scripts/createAdmin.js`

LEARNING NOTE: CONTROLLED ADMIN CREATION
Administrators cannot register through the public website.
Passwords are hashed before being stored in MariaDB.

### `api/utils/orderDates.js`

LEARNING NOTE: BUSINESS RULE VALIDATION
Enforce two calendar days' notice in Singapore.
UTC arithmetic avoids dependence on server timezone.

### `frontend/src/App.jsx`

FF04 / LO5: SPA routing with static and dynamic URL parameters.
All customer and management pages now use React.

### `frontend/src/components/AccountMenu.jsx`

LEARNING NOTE: useState manages dropdown visibility.
useRef identifies the dropdown DOM element.
useEffect registers and cleans up browser event listeners.
Props allow this component to serve both account types.

### `frontend/src/components/AdminHeader.jsx`

LEARNING NOTE: useState and event handlers control
the responsive navigation menu and conditional rendering.

### `frontend/src/components/AuthSession.jsx`

LEARNING NOTE: useEffect retrieves REST API data on mount.
Separate atoms allow independent authentication sessions.

### `frontend/src/components/BusinessFields.jsx`

LEARNING NOTE: Reusable controlled component using props.

### `frontend/src/components/ChocolateConcierge.jsx`

LEARNING NOTE: INTERACTIVE REACT COMPONENT
State controls visibility, dimensions and conversation history.
Refs support pointer interactions and automatic scrolling.

### `frontend/src/components/ChocolateConcierge.jsx`

LEARNING NOTE: React responds to shared Jotai state.
The acknowledgement uses the server-confirmed order,
not an AI-generated estimate.

### `frontend/src/components/Collection.jsx`

FF01: State, hooks and list rendering.
FF02: Read operation in CRUD.
FF04: REST API integration.

LO2: Demonstrate useState and useEffect.
LO3: Pass product data to a reusable child component.

useEffect retrieves external data after rendering.
An empty dependency array runs the effect on mounting.
The state setter triggers a new render when data arrives.

### `frontend/src/components/DeactivateAccount.jsx`

LEARNING NOTE: Conditional rendering based on authentication method.

### `frontend/src/components/FlashMessage.jsx`

LEARNING NOTE: Shared notification component.
useEffect controls automatic dismissal and timer cleanup.

### `frontend/src/components/Footer.jsx`

FF01: Reusable component and JSX expressions.
Curly braces evaluate JavaScript inside JSX.

### `frontend/src/components/FormInput.jsx`

LEARNING NOTE: REUSABLE COMPONENTS AND PROPS
The parent supplies labels, values and event handlers.
Controlled inputs receive their values from React state.
Local useState controls password visibility independently
for each instance of this reusable component.

### `frontend/src/components/Gallery.jsx`

FF01: JSX and reusable React components.
LO3: Component composition.
Original Module 8 design retained during migration.

### `frontend/src/components/GoogleSecurity.jsx`

LEARNING NOTE: Props, external services and effect cleanup.
The server verifies identity before updating login methods.

### `frontend/src/components/GoogleSignIn.jsx`

LEARNING NOTE: REUSABLE COMPONENT, EFFECTS AND STATE
useEffect connects React to an external Google service.
useRef identifies the DOM element used by Google's button.
Jotai shares authentication state across the application.

### `frontend/src/components/Header.jsx`

FF01: React state and event handling.
LO2: Demonstrate useState and event handlers.

Unlike direct DOM manipulation, changing state causes
React to re-render the relevant interface automatically.

### `frontend/src/components/Header.jsx`

LEARNING NOTE: SHARED STATE AND CONDITIONAL RENDERING
The navigation changes according to the user's role.

### `frontend/src/components/Hero.jsx`

FF01: JSX and reusable React components.
LO3: Component composition.
Original Module 8 design retained during migration.

### `frontend/src/components/LoginForm.jsx`

LEARNING NOTE: REUSABLE FORM COMPONENT
The same login form serves customers and administrators.
The admin prop determines the portal and destination.

### `frontend/src/components/ProductCard.jsx`

FF01: Props, JSX expressions and conditional rendering.
LO3: Demonstrate a component accepting props.

Props pass information from a parent component to a child.
Props are read-only and should not be directly modified.

### `frontend/src/components/ProductForm.jsx`

FF02: Controlled form inputs and form submission.
LO2: Process text, number, textarea, checkbox and file inputs.
LO3: Receive data and callback functions through props.

### `frontend/src/components/ProtectedRoute.jsx`

LEARNING NOTE: CONDITIONAL RENDERING AND PROPS
This reusable component controls which pages
authenticated customers and administrators can see.

Backend middleware independently enforces security.

### `frontend/src/components/Story.jsx`

FF01: JSX and reusable React components.
LO3: Component composition.
Original Module 8 design retained during migration.

### `frontend/src/main.jsx`

FF01: React application entry point.
createRoot connects React to the HTML root element.
StrictMode helps identify development-time problems.

### `frontend/src/pages/Account.jsx`

LEARNING NOTE: READ AND UPDATE OPERATIONS
GET retrieves account details from the REST API.
PUT updates existing records.
useEffect retrieves data when the component mounts.

### `frontend/src/pages/AdminSecurity.jsx`

LEARNING NOTE: Controlled form state and event handling.

### `frontend/src/pages/Backend.jsx`

LEARNING NOTE: Reusable dashboard cards and props.
Management links are rendered from an array of objects.

### `frontend/src/pages/ChangePassword.jsx`

LEARNING NOTE: REUSABLE FORM COMPONENTS
FormInput is reused for all three password fields.
Controlled inputs and validation protect form integrity.
PUT updates the authenticated user's password.

### `frontend/src/pages/Checkout.jsx`

FF01: Reactive state and conditional rendering.
FF02: Controlled forms, radio buttons and POST requests.
FF03: Shared state across checkout and confirmation.
FF04: Navigate after a successful API request.

### `frontend/src/pages/Checkout.jsx`

LEARNING NOTE: SHARED STATE AND DERIVED VALUES
Authenticated checkout uses the customer's account identity.
Customer order preferences use controlled form inputs.

### `frontend/src/pages/Confirmation.jsx`

FF03: Read shared state from another component.
LO4: Checkout and confirmation share the submitted order.

### `frontend/src/pages/CustomerOrderDetail.jsx`

LEARNING NOTE: DYNAMIC ROUTES AND PROPS
Wouter passes the order ID through route parameters.
The backend independently verifies order ownership.

### `frontend/src/pages/CustomerOrders.jsx`

LEARNING NOTE: REST API, useEffect AND LIST RENDERING
Retrieve the authenticated customer's orders on mount.
Store the returned array in React state.
map() renders each order using its unique database ID.

### `frontend/src/pages/Home.jsx`

FF01: Component composition.
LO3: Build an interface using reusable components.

### `frontend/src/pages/Login.jsx`

LEARNING NOTE: COMPONENT COMPOSITION
A page is composed of reusable child components.

### `frontend/src/pages/ManageOrders.jsx`

FF02: Controlled search and select inputs.
FF04: Query parameters and REST API retrieval.

### `frontend/src/pages/ManageProducts.jsx`

FF02: CRUD and immutable array operations.
FF03: Shared application state using Jotai.
FF04: REST API requests using Axios.
LO4: Create, update and delete elements from an array in state.

### `frontend/src/pages/ManageUsers.jsx`

LEARNING NOTE: Controlled forms, REST requests,
array state, filtering and conditional rendering.

### `frontend/src/pages/OrderDetail.jsx`

FF01: Reusable components and props.
FF02: Controlled select inputs and PUT update.
Database transactions remain the responsibility of Express.

### `frontend/src/pages/Register.jsx`

LEARNING NOTE: CONTROLLED FORMS AND OBJECT STATE
Multiple input values are stored in one state object.
The spread operator preserves existing fields when
one input changes.

### `frontend/src/pages/SavedAddresses.jsx`

LEARNING NOTE: CRUD with array state, controlled inputs,
useEffect, reusable components and REST endpoints.

### `frontend/src/state/auth.js`

LEARNING NOTE: GLOBAL STATE MANAGEMENT
Jotai atoms allow multiple React components to share
authentication state without passing props through
every intermediate component (prop drilling).

undefined = checking session
null = signed out
object = authenticated user

### `frontend/src/state/orderDraft.js`

LEARNING NOTE: Shared state with session persistence.
Only non-sensitive product preferences are stored.

### `frontend/src/state/orders.js`

FF03: Share the submitted order with the confirmation page.
Customer details are kept in memory, not localStorage.

### `frontend/src/state/products.js`

FF03: Sharing state between independent components.
FF05: Global state management.
LO4: The storefront and management page share this array.
Updating the atom triggers subscribed components to render.

### `frontend/src/utils/orders.js`

LEARNING NOTE: DATE VALIDATION
Calculate calendar days in Singapore, independent of the
browser's local timezone. The API validates this separately.
