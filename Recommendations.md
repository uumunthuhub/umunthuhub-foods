Umunthuhub Foods --- Product Recommendations
Document: recommendations.md
Product direction: AI-powered Restaurant & Food Commerce Platform
Status: Proposed product strategy
Prepared: November 2026

1. Executive recommendation
Position Umunthuhub Foods as a modular, multi-tenant restaurant and
food-delivery platform rather than a collection of ordering screens.

The product should serve three commercial markets:

1. Developers and agencies --- license reusable UI and, later, a
   complete starter kit.
2. Restaurants and food businesses --- subscribe to hosted
   restaurant-management and ordering software.
3. Food-delivery operators and enterprise customers --- license or
   subscribe to a configurable multi-tenant platform.
Retain ownership of the intellectual property. Prefer recurring SaaSrevenue while keeping developer licensing as an additional sales
channel.

The backend has not yet been started. Therefore, all backend, AI,
integration and enterprise capabilities in this document are proposed
features, not claims about existing functionality.
2. Product vision and positioning
Proposed product name
Umunthuhub Foods
Proposed positioning
AI-powered Restaurant & Food Commerce Platform

One ecosystem for restaurant operations, online ordering, delivery
management, customer engagement and business intelligence.
Product principles

- Multi-tenant by design, with strict tenant data isolation.
- API-first, so web, mobile, POS and third-party integrations use
  consistent business services.
- Modular, so customers can subscribe to the capabilities they need.
- White-label capable, with configurable branding and business
  settings.
- AI-assisted, with measurable operational benefits rather than
  novelty chatbots.
- Secure and auditable, especially for payments, refunds, customer
  data and administrative actions.
- Suitable for Malawi and other markets through configurable
  currencies, languages, payment providers, tax rules and delivery
  settings.

3. Proposed product modules
3.1 Customer commerce

- Customer registration, authentication and profile management.
- Restaurant discovery and search.
- Restaurant pages, menus, categories and product availability.
- Cart, checkout and order placement.
- Delivery or collection options.
- Order status and tracking.
- Order history, ratings and reviews.
- Loyalty points, offers and saved favourites.
- Customer support and order assistance.
3.2 Restaurant and vendor management
- Restaurant onboarding and approval.
- Branch and operating-hours management.
- Menu, modifier, pricing and availability management.
- Order acceptance, preparation and fulfilment workflows.
- Kitchen order management.
- Sales and operational reports.
- Staff accounts, roles and permissions.
- Payout and settlement reporting.
- Promotions and customer engagement.
3.3 Rider and delivery operations
- Rider onboarding and verification.
- Availability and shift status.
- Delivery assignment and acceptance.
- Pickup and delivery status updates.
- Location sharing while on an active delivery.
- Delivery zones and serviceability rules.
- Estimated delivery times.
- Rider earnings and delivery history.
- Delivery performance and exception reporting.
3.4 Platform administration
- Tenant, restaurant and branch management.
- Customer, staff and rider administration.
- Role-based access control.
- Restaurant approval and suspension workflows.
- Commission and platform-fee configuration.
- Subscription and billing administration.
- Payment and settlement oversight.
- Promotions and platform-wide configuration.
- Audit logs and operational reports.
- Support and dispute management.
3.5 Point of sale and kitchen display
- Walk-in, collection and online orders.
- POS order entry.
- Kitchen order tickets and preparation status.
- Receipt generation.
- Cash and payment reconciliation.
- Menu and stock synchronization.
- Kitchen display system (KDS).
- Staff permissions and shift reporting.
3.6 Inventory and procurement
- Ingredient-level stock management.
- Recipes and ingredient consumption.
- Automatic stock deduction when configured.
- Stock adjustments and wastage recording.
- Supplier directory.
- Purchase orders and receiving.
- Reorder thresholds.
- Expiry and batch tracking where appropriate.
- Inventory valuation and stock reports.
3.7 Marketing and loyalty
- Customer loyalty points and membership tiers.
- Referral campaigns.
- Discount and promotional codes.
- Customer segmentation.
- Abandoned-cart recovery.
- Scheduled campaigns.
- SMS, email and supported messaging integrations.
- Campaign performance reports.
3.8 Multi-branch and enterprise management
- Centralized organization management.
- Branch-specific staff and permissions.
- Branch-level or shared inventory.
- Inter-branch stock transfers.
- Centralized or branch-specific menus.
- Branch comparisons and consolidated reports.
- Organization-level billing and configuration.
3.9 Financial management
- Sales, refunds and adjustments.
- Revenue and expense tracking.
- Commission calculations.
- Rider payments and restaurant settlements.
- Reconciliation reports.
- Configurable tax settings.
- Exportable financial reports.
- Profit and loss reporting, subject to reliable cost data.
Financial features should be designed with clear audit trails. The
platform should not present estimates as audited accounting records.

4. AI strategy: FoodOps Copilot
Create a shared AI capability called FoodOps Copilot. It should
provide role-aware assistance to customers, restaurant owners, managers,
riders and platform administrators.

AI should be implemented through the backend, not called directly from
untrusted frontend clients.
4.1 AI Restaurant Assistant
Allow authorized restaurant users to ask questions such as:

- Which meals generated the most revenue this week?
- Which products are not selling?
- Which customers have not ordered recently?
- How did sales compare with the previous month?
- Prepare a weekly performance summary.
The assistant should use approved, tenant-scoped business tools and
data. It must not query another tenant's records.
4.2 Personalized food recommendations
- Recommend meals based on prior orders and stated preferences.
- Suggest complementary items.
- Support budget-aware discovery.
- Support dietary preferences where menu data is available.
- Improve restaurant and menu search using natural-language queries.
Recommendations must use actual menu, price, availability and
serviceability data. The AI must not invent products, prices or stock
status.
4.3 Demand and inventory forecasting
Use historical orders, day-of-week patterns, seasonality, promotions and
stock consumption to estimate:
- Expected order volume.
- Likely best-selling menu items.
- Ingredient requirements.
- Potential stock shortages.
- Reorder suggestions.
Start with reporting and simple statistical baselines. Introduce
predictive models only after enough clean historical data has been
collected. Show forecast confidence and allow managers to review
recommendations.
4.4 AI Menu Intelligence
- Generate menu descriptions from owner-provided details.
- Suggest categories, tags and search keywords.
- Draft promotional captions.
- Identify high- and low-performing items.
- Identify frequently purchased item combinations.
- Suggest promotion candidates using sales and margin data.
- Optionally generate promotional imagery, with clear review and usage
  controls.
AI must not invent ingredients, allergens, nutritional claims or product
characteristics. Restaurant staff must review generated content before
publishing.
4.5 Customer support and ordering assistant
Allow customers to ask about:
- Actual order status.
- Delivery availability.
- Restaurant menus and opening hours.
- Payment status.
- Supported cancellation or modification options.
The assistant should retrieve live information through authorized
backend functions. Actions such as cancellation, refunds, address
changes or order modifications must follow business rules, permissions
and confirmation requirements.
4.6 Risk and abuse detection
Identify patterns that may warrant review, including:
- Repeated unusual refund requests.
- Abnormal promotional-code use.
- Coordinated suspicious ordering patterns.
- Unusual account or transaction activity.
Use risk scores to prioritize human review. Do not automatically accuse,
penalize or permanently block customers based only on a model
prediction. Provide review, appeal and audit processes.
4.7 AI Business Intelligence for platform administrators
Create an Umunthuhub Intelligence area for authorized platform
administrators:
- Platform-wide performance summaries.
- Revenue and commission trend analysis.
- Restaurant growth and decline indicators.
- Delivery bottleneck analysis.
- Customer retention and churn indicators.
- Risk and operational exception summaries.
- Natural-language report generation.
Platform-wide insights must use carefully controlled aggregate data.
Tenant-identifiable information should only be exposed to roles with
explicit authorization and a legitimate operational need.

5. FoodOps Copilot by user role
  User                                Proposed assistance
  Customer                            Discover meals, compare options and
get order support

  Restaurant owner                    Understand sales, stock,
profitability and customer trends

  Restaurant manager                  Review daily operations and prepare
reports

  Kitchen staff                       View clear order and preparation
information

  Rider                               Understand delivery instructions
and route information

  Platform administrator              Analyze platform operations and
exceptions
Corporate manager                   Compare branches and generate
organization reports
AI actions should be permission-aware. Any action affecting money,
orders, customer accounts, inventory or published content should require
the appropriate authorization and, where appropriate, human
confirmation.
6. AI and technical architecture
6.1 Proposed architecture
Customer Web / Customer Mobile
Restaurant Portal / Rider App
Platform Admin / POS / KDS
             |
             v
        NestJS API
 Authentication | Authorization
 Tenant Context | Business Services
             |
             +-----------------------+
             |                       |
             v                       v
      Core Application          AI Service Layer
      Orders                    Provider Abstraction
      Restaurants               Prompt and Tool Registry
      Menus                     Tenant-scoped Context
      Payments                  Usage and Cost Controls
      Delivery                  Safety and Audit
      Inventory                 Evaluation and Monitoring
             |                       |
             +-----------+-----------+
                         |
                         v
                Data and Infrastructure
                PostgreSQL
                Redis / Background Jobs
                Object Storage
                Analytics / Reporting
                Optional pgvector
6.2 Suggested technology stack
  Area                                Suggested technology
  Customer web                        Next.js, React and TypeScript

  Mobile                              Flutter or React Native

  Backend                             NestJS

  Database                            PostgreSQL

  ORM                                 Prisma

  Authentication                      Supabase Auth or a properly
implemented NestJS authentication
service

  Realtime                            WebSockets

  Background jobs                     BullMQ and Redis

  File storage                        Supabase Storage or S3-compatible
storage

  AI providers                        OpenAI API, with a
provider-independent abstraction

  Forecasting                         Python, scikit-learn or XGBoost
when justified by data

  Semantic search                     PostgreSQL with pgvector, where
useful

  API documentation                   OpenAPI / Swagger

  Deployment                          Docker and a suitable cloud or VPS
environment
Monitoring                          Centralized logs, error monitoring
and service metrics
Choose one mobile framework based on the existing codebase and team
capability. Avoid maintaining duplicate mobile implementations without a
clear business reason.
6.3 AI service requirements

- Centralized server-side AI integration.
- Provider abstraction to reduce vendor lock-in.
- Per-tenant usage and cost accounting.
- Rate limits and fair-use controls.
- Tenant-scoped retrieval and tool execution.
- Prompt and model versioning.
- Structured output validation.
- Audit logs for AI-assisted actions.
- Human confirmation for consequential operations.
- Evaluation datasets and regression tests.
- Fallback behavior when an AI provider is unavailable.
- Data-retention and privacy controls.
Do not send payment credentials, secrets or unnecessary personal
information to AI providers. Review provider data-processing terms
before using customer or business data.

7. Malawi and regional market readiness
Prioritize practical local integrations and configurable regional
behavior:

- Malawi Kwacha (MWK) and configurable currencies.
- Airtel Money and TNM Mpamba, subject to provider access and
  commercial approval.
- Bank and card payment integrations where available.
- Cash-on-delivery workflows.
- SMS notifications.
- WhatsApp Business integration where approved and supported.
- Configurable delivery zones and fees.
- English and a phased Chichewa-language experience.
- Configurable taxes and business details.
- Low-bandwidth-friendly customer and staff experiences.
Do not advertise a payment or messaging integration until it has been
implemented, tested and approved by the relevant provider.

8. API-first and white-label requirements
API-first

- Document APIs using OpenAPI.
- Use consistent validation and error formats.
- Version public APIs.
- Apply authentication, authorization and rate limits.
- Provide webhooks for relevant order and payment events.
- Support integration credentials with scoped permissions.
- Keep business rules in backend services rather than duplicating them
  in clients.
White-label
Support configurable:
- Logo and brand assets.
- Colors and typography settings.
- Custom domains and subdomains.
- Business name and contact details.
- Currency and locale.
- Payment providers.
- Delivery zones and fee rules.
- Notification templates.
- Feature availability by subscription plan.
White-labeling should not allow a licensee to remove ownership notices
where the applicable license requires them.

9. Recommended implementation roadmap
Phase 0 --- Product and codebase audit

- Review the existing web, mobile and admin applications.
- Inventory screens, components and current interactions.
- Identify incomplete, duplicated or demo-only functionality.
- Define user roles and end-to-end workflows.
- Document the domain model and tenant boundaries.
- Establish coding standards, testing and deployment conventions.
- Prepare a UI-kit release independently of the backend.
Deliverables: codebase assessment, product requirements,
architecture decision records, initial backlog and UI-kit documentation.
Phase 1 --- Backend foundation
- Authentication and account lifecycle.
- Organizations, tenants and branches.
- Roles and permissions.
- Restaurant profiles.
- Menus, categories, products and modifiers.
- Customer profiles and addresses.
- Order creation and lifecycle.
- Administrative audit events.
- Tenant isolation tests.
Exit criteria: a customer can place an order, a restaurant can
manage it, and an authorized administrator can oversee it without
cross-tenant data exposure.
Phase 2 --- Payments and fulfilment
- Payment-provider abstraction.
- Payment initiation and verified callbacks.
- Refund and reconciliation workflows.
- Delivery zones and fees.
- Rider onboarding and assignment.
- Delivery status and location updates.
- Notifications.
- Operational reporting.
Exit criteria: complete, tested order-to-delivery workflows with
reliable payment-state handling.
Phase 3 --- Restaurant operations
- POS and kitchen display.
- Inventory and recipe costing.
- Supplier and purchase-order management.
- Loyalty and promotions.
- Multi-branch operations.
- Financial and settlement reporting.
Exit criteria: pilot restaurants can operate meaningful daily
workflows using the platform.
Phase 4 --- FoodOps Copilot foundations
Start with low-risk, measurable AI capabilities:
- Natural-language business reports.
- AI-generated menu descriptions.
- Customer support based on actual order data.
- Menu search and recommendations.
- AI usage tracking and tenant controls.
Exit criteria: AI responses are grounded in authorized data, costs
are measurable, and outputs can be evaluated.
Phase 5 --- Predictive intelligence
- Demand forecasting.
- Ingredient and stock predictions.
- Customer retention indicators.
- Delivery performance analysis.
- Risk and abuse detection.
Exit criteria: models are evaluated against baseline methods and
display appropriate uncertainty.
Phase 6 --- SaaS and enterprise readiness
- Subscription plans and entitlements.
- Billing and payment collection.
- Tenant onboarding.
- White-label configuration.
- Usage limits and metering.
- Backups and recovery.
- Monitoring and incident procedures.
- Security assessment.
- Support and service-level definitions.
- Enterprise integrations and deployment options.
Exit criteria: customers can be onboarded, billed, supported and
safely operated at scale.
 1. Commercial strategy and licensing
Retain ownership of the underlying intellectual property. Offer clearly
separated products with explicit usage rights.
10.1 UI kit licensing --- current opportunity
Indicative launch pricing, subject to code quality, documentation and
market testing:

  Offering                       Indicative price
