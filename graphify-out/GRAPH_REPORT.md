# Graph Report - phishlens  (2026-12-09)

## Corpus Check
- 269 files · ~175,741 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 34 file(s) not represented in the graph (top: .mmd 9, (none) 8, .eml 8)

## Summary
- 2086 nodes · 4973 edges · 148 communities (112 shown, 36 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 228 edges (avg confidence: 0.93)
- Token cost: 61,288 input · 32,468 output

## Graph Freshness
- Built from commit: `8a2a6a04`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Dashboard.tsx
- Data Repository and Profiles
- domain_age.py
- test_evaluate_modern.py
- test_api.py
- templates.py
- synthetic.py
- sheet.tsx
- Frontend Auth and API
- devDependencies
- GitHub Actions CI
- App Lifecycle and Dependencies
- corpus.py
- registry.py
- background.js
- Settings
- AnalysesAreaChart.tsx
- panel-state.test.mjs
- AppHeader.tsx
- numpy
- evaluate_modern.py
- Project Documentation and Planning
- Application Settings and Webhooks
- Project Report Structure
- Vite TypeScript Environment
- source_leak_test.py
- API Auth and Scoring
- sidebar.tsx
- Explainability Module Package
- theme.tsx
- Project File Inventory
- Button
- Feature Expansion Report
- Test Suite Package
- Database URL Utilities
- Presentation Deck Automation
- Demo Script and Flow
- webhooks.py
- Deployment Architecture Diagram
- Project Schedule Gantt Chart
- Optimal Technical Decisions
- Slide Deck Documentation
- Report Chapter One Scripts
- PhishLens: one-page project brief
- test_faithfulness.py
- Training methodology and measurements
- Risks and Limitations
- AnalysisDetail.tsx
- Docker Entrypoint Script
- Report Generator Source
- Backend PowerShell Script
- test_score_members_reports_every_candidate_and_the_aggregate
- Explainability Module Initialization
- Data Ingestion Initialization
- Open manual actions
- Machine Learning Initialization
- dependencies
- Tests Module Initialization
- User Study Objectives
- Database ER Diagram
- 06 - Frontend design
- Project Gantt Chart
- Explainability Architecture Diagram
- Slide Deck Documentation
- Chapter 12 Scripts
- User Study (Objective 5)
- Database Entity-Relationship Diagram
- Deployment Architecture Diagram
- Project Gantt Chart Diagram
- Explainability and SHAP Architecture Diagram
- Review-1 Slide Deck Readme
- phishlens-backend
- manifest.json
- 21 - Modern corpus evaluation plan
- auth-manager.js
- test_email_verification.py
- conftest.py
- 8. Plan phases
- dropdown-menu.tsx
- email_parser.py
- 14. The four-candidate protocol (2026-11-11)
- ExtractionContext
- 17. The source-leak test (2026-11-12)
- Released models
- 15. The Kaggle corpora (2026-11-12)
- 18. Operating points and calibration (2026-11-12)
- 11 - Security and privacy
- 7. Hypotheses
- raw-email.js
- 9. Gate summary
- json
- common.py
- result-cache.js
- App.tsx
- extension/package.json
- evaluate.py
- Review Focus
- ReasonCard.tsx
- check_contrast.py
- analysis_service.py
- behavioral_features.py
- PhishLens for Gmail (Chrome Extension)
- content.js
- PhishLens Dashboard & Full-App Redesign (`dashboard-4-v1` System)
- package.json
- scripts
- config.py
- vite.config.ts
- setup.ts
- @playwright/test
- repository.py
- dashboard-bridge.js
- sw/package.json
- pathlib
- QuickActions.tsx
- test_evaluate_modern.py
- cn
- useRefresh
- download_datasets.py
- _cli_date
- SidebarForwardingCard.tsx
- _reset_caches
- pytest
- panel.js
- operating_points
- AppShell.tsx
- audit_model.py
- collapsible.tsx
- make_matplotlib_figures.py
- test_health_is_reachable_without_the_api_prefix

## God Nodes (most connected - your core abstractions)
1. `cn()` - 119 edges
2. `Settings` - 57 edges
3. `react` - 46 edges
4. `Card()` - 38 edges
5. `CardContent()` - 38 edges
6. `Button` - 37 edges
7. `ExtractionContext` - 33 edges
8. `parse_email()` - 33 edges
9. `main()` - 32 edges
10. `analyze()` - 31 edges

## Surprising Connections (you probably didn't know these)
- `3.2 Interfaces` --references--> `Settings`  [INFERRED]
  docs/report/final-report.md → backend/app/core/config.py
- `Important UI contracts` --references--> `safeRedirectPath()`  [INFERRED]
  docs/06-frontend-design.md → frontend/src/auth.tsx
- `2026-11-06 (deployment) - Branches merged, frontend live on Vercel, Supabase provisioned` --references--> `init_db()`  [INFERRED]
  docs/02-project-log.md → backend/app/db/session.py
- `2026-11-06 (later) - Real-corpus download, loader fix, and the first measured result` --references--> `load_dir()`  [INFERRED]
  docs/02-project-log.md → backend/training/corpus.py
- `Corpus preparation` --references--> `load_dir()`  [INFERRED]
  docs/datasets/README.md → backend/training/corpus.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Literature to Methodology Specification Chain** — docs_report_01_introduction_and_literature_survey_doc, docs_report_02_problem_identification_and_objectives_doc, docs_report_03_proposed_methodology_part_1_doc [EXTRACTED 0.95]
- **PhishLens Core Detection and Explanation Pipeline** — docs_original_first_architecture_design_email_parser, docs_original_first_architecture_design_feature_extraction_engine, docs_original_first_architecture_design_shap_engine, docs_original_first_architecture_design_risk_scorer [EXTRACTED 0.95]
- **Core Architectural Decisions** — docs_decisions_adr_001_modular_monolith_adr001, docs_decisions_adr_002_inbound_email_webhook_first_gmail_api_later_adr002, docs_decisions_adr_003_shared_feature_code_for_training_and_serving_adr003, docs_decisions_adr_004_synchronous_processing_first_adr004 [EXTRACTED 1.00]
- **PhishLens Analysis and Triage Flow** — docs_04_architecture_email_parser, docs_04_architecture_feature_engine, docs_04_architecture_ml_inference, docs_04_architecture_shap_engine, docs_04_architecture_reason_engine, docs_04_architecture_risk_scorer [EXTRACTED 1.00]
- **Model Training and Synthetic Data Handling** — docs_decisions_adr_006_forwarding_prefer_attachment_adr_006, docs_decisions_adr_007_sender_history_only_from_safe_or_known_good_mail_adr_007, docs_decisions_adr_009_synthetic_generator_is_for_pipeline_testing_only_adr_009 [INFERRED 0.80]

## Communities (148 total, 36 thin omitted)

### Community 0 - "Dashboard.tsx"
Cohesion: 0.18
Nodes (33): Task 10: Settings, login, and status, App(), AppShell(), RiskMixChart(), EvidencePanel(), Badge(), badgeVariants, Card() (+25 more)

### Community 1 - "Data Repository and Profiles"
Cohesion: 0.07
Nodes (24): test_a_corrupt_encoded_word_subject_does_not_raise(), test_a_date_outside_the_platform_range_is_dropped_not_raised(), test_a_display_name_starting_with_a_dot_is_dropped(), test_a_normal_display_name_is_kept(), test_a_sender_with_only_punctuation_keeps_the_address(), test_a_sender_without_an_address_is_rejected(), test_build_message_drops_a_row_without_the_fields_a_message_needs(), test_build_message_keeps_the_headers_the_row_carries() (+16 more)

### Community 2 - "domain_age.py"
Cohesion: 0.08
Nodes (16): CachedRdapDomainAge, _default_fetch_json(), _is_queryable_domain(), _parse_registration_timestamp(), test_default_domain_age_provider_respects_config_flag(), test_historical_domain_age_computes_age_relative_to_email_date(), test_rdap_provider_parses_registration_date_and_persists_sqlite_cache(), fake_fetch() (+8 more)

### Community 3 - "test_evaluate_modern.py"
Cohesion: 0.09
Nodes (22): _sample(), test_activation_refuses_a_personal_data_model_without_acknowledgement(), test_date_range_counts_undated_messages(), test_fpr_with_ci_is_deterministic_for_a_fixed_seed(), test_fpr_with_ci_macro_is_unweighted_domain_mean(), test_guard_leakage_blocks_overlap_and_unknown_provenance(), test_ham_summary_breaks_down_auth_and_flagged_domains(), test_in_window_keeps_dated_messages_and_drops_undated() (+14 more)

### Community 4 - "test_api.py"
Cohesion: 0.17
Nodes (9): test_auth_required_and_users_are_isolated(), test_baseline_builds_history_and_high_risk_does_not_pollute_it(), test_inline_forward_is_analysed(), test_legitimate_mail_is_low(), test_list_detail_features_delete(), test_phishing_is_scored_high_with_verified_reasons(), test_released_model_card_reports_the_out_of_sample_measurement(), test_webhook_requires_secret_and_known_alias() (+1 more)

### Community 5 - "templates.py"
Cohesion: 0.05
Nodes (14): _attachment(), Rule, SigmoidCalibrator, 1. Context and Motivation, 2.1 Clause-local negation handling for credential phrases, 2.2 Evidence-verified rules for expansion features + archive attachments, 2.3 Scoping `audit_model.py` to release artifacts by default, 2.4 Platt / Sigmoid calibration option in training (+6 more)

### Community 6 - "synthetic.py"
Cohesion: 0.29
Nodes (10): ProfileData, _build_msg(), build_samples(), DictDomainAge, _filler(), _legit_message(), _phish_message(), _rand_domain() (+2 more)

### Community 7 - "sheet.tsx"
Cohesion: 0.16
Nodes (15): 1. Styling, Tokens & Fonts, 2. Shared UI Primitives (`frontend/src/components/ui/`), 3. App Shell (`AppShell.tsx`), 4. Dashboard (`/`), 5. Remaining Pages (Consistent `Card` / `Table` / `Badge` Restyle), Design, Sheet(), SheetContent() (+7 more)

### Community 8 - "Frontend Auth and API"
Cohesion: 0.08
Nodes (26): B(), BORDER, BORDERS, caption(), cellParas(), cite(), d, F() (+18 more)

### Community 9 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, jsdom@^31.0.0, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.8, @types/react@^18.3.12, @types/react-dom@^18.3.1, typescript@^5.6.3, vite@^5.4.11 (+6 more)

### Community 10 - "GitHub Actions CI"
Cohesion: 0.07
Nodes (31): PhishLens Project, Modular Monolith Architecture, Inbound Webhook Endpoint, ADR-001: Modular Monolith, ADR-002: Inbound Email Webhook First, ADR-003: Shared Feature Code for Training and Serving, ADR-004: Synchronous Processing First, ADR-005: Template-based explanations, no LLM in v1 (+23 more)

### Community 11 - "App Lifecycle and Dependencies"
Cohesion: 0.13
Nodes (24): delete_analysis(), _detail(), forwarding_info(), get_analysis(), get_features(), list_analyses(), model_info(), my_alias() (+16 more)

### Community 12 - "corpus.py"
Cohesion: 0.10
Nodes (17): NullDomainAge, test_load_dir_accepts_extensionless_hash_named_files(), test_load_dir_reads_mbox_next_to_loose_files(), test_load_mailbox_excludes_sent_drafts_and_chat(), test_load_mailbox_filters_spam_and_trash(), test_load_mailbox_replays_history_chronologically_without_future_leakage(), test_train_corpus_mode_supports_omitted_mailbox_public_mbox_and_multi_mailbox(), campaign_key() (+9 more)

### Community 13 - "registry.py"
Cohesion: 0.14
Nodes (9): active_model(), contributions(), _explainer(), health(), health_alias(), lifespan(), load_active(), ModelBundle (+1 more)

### Community 14 - "background.js"
Cohesion: 0.16
Nodes (17): analyzeRawEmail(), ApiClientError, pingHealth(), RETRYABLE_CODES, uploadOnce(), authManager, handleSyncSession(), handleWarmup() (+9 more)

### Community 15 - "Settings"
Cohesion: 0.15
Nodes (12): Settings, _store_raw(), delete_raw_email(), purge_raw_emails(), store_raw_email(), _write_local(), test_delete_raw_email_local(), test_delete_raw_email_supabase() (+4 more)

### Community 16 - "AnalysesAreaChart.tsx"
Cohesion: 0.07
Nodes (51): Global Constraints, PhishLens Dashboard & Full-App Redesign Implementation Plan, Review Focus, Task 1: Tailwind v4 Foundation, Theme System, Path Alias, and Test Shims, Task 4: Dashboard Analytics Helpers, Charts, Upload Dropzone, and Dashboard Page, Task 6: Model Card, How It Works, Profile, Status, Login, and NotFound Pages, Task 7: Documentation Updates, Contrast Check, Full Verification, and Graphify Update, AnalysesAreaChart() (+43 more)

### Community 17 - "panel-state.test.mjs"
Cohesion: 0.19
Nodes (14): buildOriginalUrls(), detectOpenMessage(), extractAccountIndex(), extractIkFromDocument(), fetchOriginalMessage(), findAiOverviewContainer(), findMessageContainer(), findPanelAnchor() (+6 more)

### Community 18 - "AppHeader.tsx"
Cohesion: 0.21
Nodes (17): AppHeader(), Breadcrumb(), BreadcrumbEllipsis(), BreadcrumbItem(), BreadcrumbLink(), BreadcrumbList(), BreadcrumbPage(), BreadcrumbSeparator() (+9 more)

### Community 19 - "numpy"
Cohesion: 0.08
Nodes (25): load_model_dir(), main(), test_training_writes_a_candidate_model_and_provenance_without_activating(), _groups(), test_aggregate_rules_combine_calibrated_probabilities(), test_candidate_set_covers_the_documented_models(), test_grouped_split_is_70_20_10_of_groups(), test_mcnemar_counts_only_the_disagreements() (+17 more)

### Community 20 - "evaluate_modern.py"
Cohesion: 0.11
Nodes (22): HistoricalDomainAge, test_parse_date_accepts_rfc2822_and_rejects_garbage(), test_threshold_metrics_reports_probability_and_band_boundaries(), date_range(), in_window(), parse_date(), _band_counts(), _binary_metrics() (+14 more)

### Community 21 - "Project Documentation and Planning"
Cohesion: 0.10
Nodes (20): VITE_SUPABASE_ANON_KEY, VITE_SUPABASE_URL, build, env_file, environment, ports, volumes, args (+12 more)

### Community 22 - "Application Settings and Webhooks"
Cohesion: 0.28
Nodes (3): PhishLens documentation index, 6. Conclusion, PhishLens Overview

### Community 23 - "Project Report Structure"
Cohesion: 0.11
Nodes (20): defaults, runs-on, steps, run, defaults, runs-on, steps, jobs (+12 more)

### Community 24 - "Vite TypeScript Environment"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+12 more)

### Community 25 - "source_leak_test.py"
Cohesion: 0.10
Nodes (22): ablation(), _blocks(), build_matrices(), _cache_path(), cross_corpus_fpr(), featurise_65(), featurise_format(), ham_sources() (+14 more)

### Community 26 - "API Auth and Scoring"
Cohesion: 0.11
Nodes (17): Approaches considered, Architecture, Builder-check resolutions, Constraints, Data, Frontend surface, Gmail path (stretch), Goals (+9 more)

### Community 27 - "sidebar.tsx"
Cohesion: 0.14
Nodes (20): 6. Testing & Documentation, AppSidebar(), Logo(), LogoProps, SidebarContent(), SidebarContext, SidebarContextProps, SidebarFooter() (+12 more)

### Community 28 - "Explainability Module Package"
Cohesion: 0.09
Nodes (22): 02 - Project log: what was done, in order, and why, 0. Starting point, 11. CORS hardening, browser smoke test, and submission docs, 1. Architecture design  - DONE, 2026-11-06 (deployment) - Branches merged, frontend live on Vercel, Supabase provisioned, 2026-11-06 (later) - Real-corpus download, loader fix, and the first measured result, 2026-11-10 - Feature expansion, retrained model, and parameter documentation, 2026-11-10 - Full Nazario corpus fetch and a one-page project summary (+14 more)

### Community 29 - "theme.tsx"
Cohesion: 0.24
Nodes (10): applyThemeToDocument(), isTypingTarget(), resolveInitialTheme(), Probe(), Theme, ThemeContext, ThemeContextValue, ThemeProviderRoot() (+2 more)

### Community 30 - "Project File Inventory"
Cohesion: 0.14
Nodes (13): Global Constraints, PhishLens Mini-Project Delivery Plan, Review Focus, Task 11: Vercel frontend deployment, Task 12: End-to-end smoke and submission docs, Task 1: Supabase schema and RLS verification, Task 2: Real-data evaluation pipeline, Task 3: Supabase auth and Postgres serving (+5 more)

### Community 31 - "Button"
Cohesion: 0.21
Nodes (19): Task 2: Shared UI Primitives & Core Domain Badges, BandBar(), ConfirmApi, ConfirmContext, ConfirmProvider(), Options, useConfirm(), Button (+11 more)

### Community 32 - "Feature Expansion Report"
Cohesion: 0.14
Nodes (13): generateValue, key, sync, value, services, dockerContext, dockerfilePath, envVars (+5 more)

### Community 33 - "Test Suite Package"
Cohesion: 0.18
Nodes (11): 2. Scoring and decision parameters, 3. Feature vector (65, in model order), 4. What the new v0.2 features do and do not buy, 5. Related pages, Action - 6, Attachment - 8, Behaviour - 10, Header - 13 (+3 more)

### Community 34 - "Database URL Utilities"
Cohesion: 0.18
Nodes (11): Detailed Processing Pipeline Diagram, End-to-End Sequence Diagram, ML Workflow and Model Development Diagram, Methodology Phases and Output Diagram, References (IEEE style), Report Chapter 1 & 2: Introduction and Literature Survey, Report Chapter 3: Problem Identification and Objectives, Candidate ML Models (Logistic Regression, Random Forest, XGBoost) (+3 more)

### Community 35 - "Presentation Deck Automation"
Cohesion: 0.15
Nodes (13): 4.10 Risk scoring and bands, 4.11 Backend and API design, 4.12 Data model, 4.13 Frontend, 4.14 Deployment and scalability, 4.15 Security and privacy, 4.16 Browser add-on (optional), 4.17 User evaluation (+5 more)

### Community 36 - "Demo Script and Flow"
Cohesion: 0.12
Nodes (17): 10. Reading path, 1. Abstract, 2. Problem and objectives, 3.1 Pipeline, 3.2 Interfaces, 3. What was built, 4. Verification (what is actually tested), 5. Data and evaluation status (+9 more)

### Community 37 - "webhooks.py"
Cohesion: 0.14
Nodes (4): inbound(), _read_body(), user_for_alias_token(), get_db()

### Community 38 - "Deployment Architecture Diagram"
Cohesion: 0.17
Nodes (12): 01 Project Overview, Email Parser, Feature Extraction Engine, ML Inference, Reason Engine, Risk Scorer, SHAP Explainer Engine, Analysis Service Pipeline (+4 more)

### Community 39 - "Project Schedule Gantt Chart"
Cohesion: 0.15
Nodes (13): Artefacts, Corpus, Known gaps, Model under evaluation, Per-group ablation (65 features, XGBoost), Promoted serving model (measured the same way), Real-Corpus Evaluation (measured), Reproducing (+5 more)

### Community 40 - "Optimal Technical Decisions"
Cohesion: 0.12
Nodes (15): 1. Service-worker-only backend transport, 2. Long-lived `chrome.runtime.connect` port for analysis, 3. Dashboard session bridge via content script (`localStorage`), 4. Supabase token refresh mutex and rotation safety, 5. Original email source fetch (`view=om`) with isolated DOM adapter, 6. Shadow DOM panel and honest risk presentation, Data Flow, In scope (+7 more)

### Community 41 - "Slide Deck Documentation"
Cohesion: 0.14
Nodes (14): 12 - Deployment, Current frontend deployment, Current Supabase project, Docker Compose, Docker on Windows, Email verification, Hosting options (provider not fixed), Inbound email - giving the bot a real address (+6 more)

### Community 42 - "Report Chapter One Scripts"
Cohesion: 0.20
Nodes (10): `backend/app/` - FastAPI service, `backend/data/sample_emails/`, `backend/tests/`, `backend/training/` and `backend/scripts/`, `docs/`, `extension/` - Gmail Manifest V3 extension, File inventory, Other (+2 more)

### Community 43 - "PhishLens: one-page project brief"
Cohesion: 0.14
Nodes (14): Data on disk, PhishLens: one-page project brief, Run it locally (Windows), The four-candidate protocol (2026-11-11), The Kaggle corpora (2026-11-12), The number that matters, and the catch, The numbers a triage tool is judged on (2026-11-12), The source-leak test (2026-11-12) (+6 more)

### Community 44 - "test_faithfulness.py"
Cohesion: 0.07
Nodes (30): band_of(), cited_features(), deletion_check(), reference_values(), stability_check(), build_reasons(), fallback_reason(), Reason (+22 more)

### Community 45 - "Training methodology and measurements"
Cohesion: 0.12
Nodes (16): 10. What is NOT tested, 11. The commands, 1. The question the review raised, 2. Which features carry the leak, 3. The modern phishing corpus, 4. The split, 6. The spread across seeds, 8. Are the reasons faithful? (+8 more)

### Community 46 - "Risks and Limitations"
Cohesion: 0.36
Nodes (4): dup_para(), setc(), setp(), shape()

### Community 47 - "AnalysisDetail.tsx"
Cohesion: 0.20
Nodes (14): Self-Review, BAND_STYLES, RiskBadge(), Input(), filterCases(), paginate(), mockCases, History() (+6 more)

### Community 48 - "Docker Entrypoint Script"
Cohesion: 0.18
Nodes (11): Corpus preparation, Dataset card and corpus guide, Kaggle corpora, Licences and terms, Note on git, Phishing Pot corpus, Sizes and statistics, Sources and upstream URLs (+3 more)

### Community 49 - "Report Generator Source"
Cohesion: 0.33
Nodes (7): PhishLens System Architecture (v1 Design), Email Parser, Feature Extraction Engine, Risk Scorer, Sender History Store, SHAP Explainer Engine, Original PhishLens Project Definition

### Community 50 - "Backend PowerShell Script"
Cohesion: 0.29
Nodes (6): Decisions, Documentation, Feature expansion, retrained model, and parameter documentation, Follow-ups, Retrained model, Verification

### Community 51 - "test_score_members_reports_every_candidate_and_the_aggregate"
Cohesion: 0.13
Nodes (14): predict_proba(), Aggregation, Approaches considered, Artifacts, Candidates, Design, `evaluate_modern.py`, Goals (+6 more)

### Community 52 - "Explainability Module Initialization"
Cohesion: 0.29
Nodes (7): 13 - Testing and evaluation, Automated tests (`cd backend && python -m pytest -q`) - 144 passing, 1 skipped, Evaluation experiments (to run on REAL data), Frontend, Modern-mail operating points and calibration, Real-data evaluation harness, What not to claim

### Community 53 - "Data Ingestion Initialization"
Cohesion: 0.33
Nodes (6): 16 - Demo script, Before the session (do the day before, not in the room), Closing (30 seconds), Demo flow, Fallbacks, Questions to expect

### Community 54 - "Open manual actions"
Cohesion: 0.67
Nodes (3): 1. Test against a non-Gmail provider mailbox (e.g., Microsoft 365 / Exchange), Already handled - do not redo, Open manual actions

### Community 55 - "Machine Learning Initialization"
Cohesion: 0.33
Nodes (6): 5.1 Deliverables, 5.2 Planned measurable targets (to be validated, not results), 5.3 Expected contributions, 5.4 Impact (SDG 9: targets 9.1, 9.c, 9.5), 5.5 Anticipated limitations and future work, 5. Expected outcomes

### Community 56 - "dependencies"
Cohesion: 0.12
Nodes (17): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, lucide-react@^1.88.0, radix-ui@^1.8.3, react@^18.3.1, react-router-dom@^6.28.0, recharts@^3.11.3 (+9 more)

### Community 57 - "Tests Module Initialization"
Cohesion: 0.33
Nodes (5): buildCommand, framework, outputDirectory, rewrites, $schema

### Community 58 - "User Study Objectives"
Cohesion: 0.40
Nodes (4): Ablation (XGBoost, drop one feature group), Held-out test set (uncalibrated models), Selected model after isotonic calibration (test), Training report

### Community 59 - "Database ER Diagram"
Cohesion: 0.33
Nodes (5): 2026-12-07 Dashboard-4-v1 System Redesign, Implemented Items, PhishLens Frontend Refinement and Defect Resolution Report, Summary of Work, Verification

### Community 60 - "06 - Frontend design"
Cohesion: 0.40
Nodes (5): 06 - Frontend design, Design system & shell (`dashboard-4-v1` layout), History of UI work, Important UI contracts, Screens

### Community 61 - "Project Gantt Chart"
Cohesion: 0.67
Nodes (3): 15 - Risks and limitations, Known limitations of v0.1 (honest list), Project risks

### Community 83 - "manifest.json"
Cohesion: 0.09
Nodes (22): action, default_icon, default_title, background, service_worker, type, content_scripts, 16 (+14 more)

### Community 84 - "21 - Modern corpus evaluation plan"
Cohesion: 0.13
Nodes (15): 10. Decision log and open questions, 11. Status, 12. What would change the plan, 13. Re-plan after the failed P2 gate (2026-11-11), 16. How to reproduce, 19.1 The candidate was measured, and rejected, 19. The candidate with the modern phishing corpus (2026-11-12), 1. Purpose and scope (+7 more)

### Community 85 - "auth-manager.js"
Cohesion: 0.27
Nodes (9): createAuthManager(), getSession(), getValidAccessToken(), refreshSession(), setSession(), normalizeSession(), SESSION_STORAGE_KEY, SUPABASE_ANON_KEY (+1 more)

### Community 86 - "test_email_verification.py"
Cohesion: 0.21
Nodes (9): UserAlias, _alias_rows(), _headers(), supabase_client(), test_confirmed_at_also_counts_as_verified(), test_unconfigured_supabase_is_503_not_a_pass(), test_unreachable_supabase_is_503_not_a_pass(), test_unverified_account_cannot_get_an_alias() (+1 more)

### Community 87 - "conftest.py"
Cohesion: 0.12
Nodes (16): current_user(), _get_jwks_client(), verify_supabase_token(), is_email_verified(), Principal, _supabase_user(), token_for(), _auth() (+8 more)

### Community 88 - "8. Plan phases"
Cohesion: 0.25
Nodes (8): 8. Plan phases, P0 - Loaders, metrics, and tests, P1 - Clean baseline, P2 - Auth-blind ablation, P3 - Retrain and calibrate a candidate, P4 - Candidate gates, P5 - Promote or stop, P6 - Documentation and privacy cleanup

### Community 89 - "dropdown-menu.tsx"
Cohesion: 0.17
Nodes (16): NavUser(), Avatar(), AvatarFallback(), AvatarImage(), DropdownMenu(), DropdownMenuCheckboxItem(), DropdownMenuContent(), DropdownMenuGroup() (+8 more)

### Community 90 - "email_parser.py"
Cohesion: 0.18
Nodes (14): Attachment, _attachments(), _auth_results(), _body_parts(), _build(), _extract_links(), _inline_forward(), Link (+6 more)

### Community 91 - "14. The four-candidate protocol (2026-11-11)"
Cohesion: 0.29
Nodes (7): 14.1 The split, 14.2 What the numbers say, 14.3 Which gates pass, and by how much, 14.4 The demo-sample gate, and what the fixtures had to become, 14.5 What each side of the failure tells us, 14.6 The promotion decision, 14. The four-candidate protocol (2026-11-11)

### Community 92 - "ExtractionContext"
Cohesion: 0.24
Nodes (18): ExtractionContext, extract_all(), sample(), feats(), _history(), test_attachment_features(), test_behaviour_detects_changes_for_known_sender(), test_behaviour_needs_minimum_history() (+10 more)

### Community 93 - "17. The source-leak test (2026-11-12)"
Cohesion: 0.33
Nodes (6): 17.1 The test, 17.2 The result: the fingerprint is real, 17.3 Does the released model exploit it?, 17.4 What may and may not be claimed, 17.5 Reproducing it, 17. The source-leak test (2026-11-12)

### Community 94 - "Released models"
Cohesion: 0.40
Nodes (4): Released models, The gate, What may go in here, Without a release

### Community 95 - "15. The Kaggle corpora (2026-11-12)"
Cohesion: 0.40
Nodes (5): 15.1 What E shows, and why it is not the win it looks like, 15.2 F: the balance restored, and the best model measured, 15.3 What the corpora did and did not buy, 15.4 The promotion decision for F, 15. The Kaggle corpora (2026-11-12)

### Community 96 - "18. Operating points and calibration (2026-11-12)"
Cohesion: 0.50
Nodes (4): 18.1 Recall at a fixed false-positive rate, 18.2 Calibration: the HIGH band can be trusted, the LOW band cannot, 18.3 Reproducing it, 18. Operating points and calibration (2026-11-12)

### Community 97 - "11 - Security and privacy"
Cohesion: 0.67
Nodes (3): 11 - Security and privacy, Data handling summary, Database isolation verification

### Community 98 - "7. Hypotheses"
Cohesion: 0.67
Nodes (3): 7.1 P2 result - the ablation, measured, 7.2 What is now built into the harness, 7. Hypotheses

### Community 99 - "raw-email.js"
Cohesion: 0.43
Nodes (5): RFC-2822, decodeHtmlEntities(), extractRawEmail(), NAMED_ENTITIES, validateMessageSize()

### Community 101 - "json"
Cohesion: 0.34
Nodes (15): audit(), mailbox_domains(), main(), _mailbox(), test_a_clean_model_directory_passes(), test_a_gzipped_leak_is_found(), test_a_leaked_email_address_fails_the_audit(), test_a_leaked_sender_domain_fails_the_audit() (+7 more)

### Community 102 - "common.py"
Cohesion: 0.14
Nodes (14): extract(), _ext(), extract(), clip(), count_hits(), count_non_negated_hits(), log1p(), split_host() (+6 more)

### Community 103 - "result-cache.js"
Cohesion: 0.31
Nodes (5): RESULT_CACHE_LIMIT, getCachedResult(), putCachedResult(), RESULT_CACHE_KEY, toCachedSummary()

### Community 104 - "App.tsx"
Cohesion: 0.09
Nodes (36): 10. Auth, deployment, and frontend foundation, 2026-12-08 - Post-login redirect fix and PhishLens Gmail Chrome extension, api, ApiError, apiFetch(), ApiInit, authHeaders(), AuthContext (+28 more)

### Community 105 - "extension/package.json"
Cohesion: 0.33
Nodes (5): name, private, scripts, test, version

### Community 106 - "evaluate.py"
Cohesion: 0.23
Nodes (7): test_evaluation_no_cwd_reports(), test_evaluation_rejects_missing_corpora(), test_evaluation_uses_grouped_split(), _write_fixtures(), main(), metrics(), run_evaluation()

### Community 107 - "Review Focus"
Cohesion: 0.22
Nodes (8): Global Constraints, PhishLens Gmail Extension Implementation Plan, Review Focus, Task 0: Branch Setup and Live Gmail `view=om` Spike, Task 1: MV3 Manifest, Pure Helpers, and Unit Test Harness, Task 2: Dashboard Session Bridge & Service Worker Auth Manager, Task 3: Service Worker Upload Client, Retry Logic, and Message Cache, Task 5: End-to-End Verification, Documentation, and Demo Packaging

### Community 108 - "ReasonCard.tsx"
Cohesion: 0.25
Nodes (8): Task 5: History & Analysis Detail Pages, FeatureTable(), sortContributions(), GROUP_LABEL, groupLabel(), ReasonCard(), FeatureRow, Reason

### Community 109 - "check_contrast.py"
Cohesion: 0.40
Nodes (7): composite(), hex_rgb(), luminance(), main(), parse_tokens(), ratio(), resolve()

### Community 110 - "analysis_service.py"
Cohesion: 0.16
Nodes (21): Analysis, Base, EmailRaw, Explanation, FeatureValue, new_id(), get_sessionmaker(), init_db() (+13 more)

### Community 111 - "behavioral_features.py"
Cohesion: 0.24
Nodes (8): cosine_distance(), extract(), style_vector(), update_profile(), registered_domain(), scale_days(), extract(), domain_of()

### Community 112 - "PhishLens for Gmail (Chrome Extension)"
Cohesion: 0.33
Nodes (5): Install (Developer Mode), PhishLens for Gmail (Chrome Extension), Privacy & Security Notice (Demo Grade), Tests, Usage

### Community 113 - "content.js"
Cohesion: 0.80
Nodes (4): disconnectPort(), refreshState(), render(), runAnalysis()

### Community 114 - "PhishLens Dashboard & Full-App Redesign (`dashboard-4-v1` System)"
Cohesion: 0.25
Nodes (7): Anti-goals & Invariants, Approaches considered, Goals, Intent, Left to the builder, Non-goals, PhishLens Dashboard & Full-App Redesign (`dashboard-4-v1` System)

### Community 115 - "package.json"
Cohesion: 0.18
Nodes (10): @fontsource-variable/geist@^5.3.1, @fontsource-variable/geist-mono@^5.3.1, react-dom@^18.3.1, name, private, type, version, @fontsource-variable/geist (+2 more)

### Community 116 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, preview, test, test:e2e, typecheck

### Community 117 - "config.py"
Cohesion: 0.20
Nodes (7): get_settings(), get_engine(), _normalize_url(), test_a_raw_at_sign_in_the_password_is_encoded(), test_an_already_encoded_password_is_not_double_encoded(), test_other_urls_are_left_alone(), test_postgres_urls_select_the_psycopg_driver()

### Community 118 - "vite.config.ts"
Cohesion: 0.33
Nodes (4): @tailwindcss/vite@^4.3.5, @vitejs/plugin-react@^4.3.4, @tailwindcss/vite, @vitejs/plugin-react

### Community 121 - "repository.py"
Cohesion: 0.13
Nodes (13): ModelVersion, SenderProfile, utc_now(), delete_analysis(), get_or_create_alias(), load_profile(), load_sender_profile(), purge_expired() (+5 more)

### Community 124 - "pathlib"
Cohesion: 0.12
Nodes (10): _tar_bz2(), test_multi_source_download_writes_manifest(), test_parse_message_date(), test_process_corpus_filters_and_masks(), download_phishing_pot(), _fetch(), main(), parse_message_date() (+2 more)

### Community 125 - "QuickActions.tsx"
Cohesion: 0.24
Nodes (14): actions, QuickActions(), Item(), ItemActions(), ItemContent(), ItemDescription(), ItemGroup(), ItemMedia() (+6 more)

### Community 126 - "test_evaluate_modern.py"
Cohesion: 0.09
Nodes (17): test_activation_keeps_the_previous_model_servable_when_the_copy_fails(), test_activation_restores_the_previous_model_when_the_final_rename_fails(), test_activation_swaps_the_candidate_in_and_keeps_the_previous(), test_ham_leakage_is_distinct_for_a_different_mailbox_file(), test_ham_leakage_treats_a_file_inside_the_trained_directory_as_the_same_source(), test_phish_leakage_compares_archive_files_not_dates(), test_phish_leakage_fails_closed_for_a_model_without_file_provenance(), test_phish_leakage_matches_a_corpus_recorded_by_digest() (+9 more)

### Community 127 - "cn"
Cohesion: 0.36
Nodes (10): CardAction(), SelectContent(), SelectGroup(), SelectItem(), SelectLabel(), SelectScrollDownButton(), SelectScrollUpButton(), SelectSeparator() (+2 more)

### Community 128 - "useRefresh"
Cohesion: 0.33
Nodes (7): `frontend/`, NOOP_REFRESH, RefreshContext, RefreshContextValue, RefreshProvider(), Probe(), useRefresh()

### Community 129 - "download_datasets.py"
Cohesion: 0.28
Nodes (11): build_manifest(), download_dataset(), _existing_for(), _extract_archive(), _fetch(), _has_emails(), _is_corpus_file(), _iter_email_files() (+3 more)

### Community 130 - "_cli_date"
Cohesion: 0.20
Nodes (7): test_cli_date_reports_a_malformed_value_instead_of_crashing(), test_leakage_check_detects_overlap_clear_and_unknown(), test_parse_cli_date_treats_naive_input_as_utc(), parse_cli_date(), _cli_date(), leakage_check(), _parse_iso()

### Community 131 - "SidebarForwardingCard.tsx"
Cohesion: 0.39
Nodes (7): Task 7: App shell, routes, and shared overlays, Task 3: Floating Collapsible `AppShell`, Header, Sidebar, and User Menu, useSession(), SidebarForwardingCard(), useToast(), AliasState, useForwardingAlias()

### Community 132 - "_reset_caches"
Cohesion: 0.21
Nodes (8): clear_cache(), clear_cache(), client(), make_client(), _make(), model_dir(), _reset_caches(), test_forwarding_endpoint_is_configured_only_with_a_real_domain_and_a_secret()

### Community 133 - "pytest"
Cohesion: 0.18
Nodes (5): test_unconfigured_supabase_returns_401(), test_wildcard_origin_is_rejected(), release_model(), supabase_config(), test_rls_hides_other_users_case()

### Community 134 - "panel.js"
Cohesion: 0.33
Nodes (9): Task 4: Isolated Gmail Detector, Shadow DOM Panel UI, and Content Script, createActionIconSvg(), createLogoSvg(), createPanelHost(), ensureMounted(), el(), placeHost(), renderPanelContent() (+1 more)

### Community 135 - "operating_points"
Cohesion: 0.17
Nodes (11): test_model_endpoint(), operating_points(), 5. The operating point, Global Constraints, Multi-Model Training, Evaluation, and Model Card Implementation Plan, Review Focus, Task 1: Isolate second mailbox and train all five candidates on primary + public corpora, Task 2: Evaluate on unseen second mailbox, primary 2026 holdout, and run privacy audit (+3 more)

### Community 136 - "AppShell.tsx"
Cohesion: 0.13
Nodes (16): ShellInner(), getRouteMeta(), NavGroupConfig, navGroups, NavItemConfig, profileNavItem, referenceNavGroup, ROUTE_META (+8 more)

### Community 137 - "audit_model.py"
Cohesion: 0.12
Nodes (6): _decodings(), _iter_mboxes(), mailbox_subject_tokens(), _project_vocabulary(), main(), main()

## Knowledge Gaps
- **30 isolated node(s):** `phishlens-backend`, `RFC-2822`, `Inbound Webhook Endpoint`, `/api/baseline`, `test_api` (+25 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 835 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **36 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `2. Shared UI Primitives (`frontend/src/components/ui/`)` connect `sheet.tsx` to `AnalysesAreaChart.tsx`, `email_parser.py`, `AppShell.tsx`, `cn`?**
  _High betweenness centrality (0.198) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `cn()` (e.g. with ``frontend/`` and `2. Shared UI Primitives (`frontend/src/components/ui/`)`) actually correct?**
  _`cn()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `phishlens-backend`, `RFC-2822`, `Inbound Webhook Endpoint` to the rest of the system?**
  _30 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Data Repository and Profiles` be split into smaller, more focused modules?**
  _Cohesion score 0.07342995169082125 - nodes in this community are weakly interconnected._
- **Why does `Link` connect `email_parser.py` to `sheet.tsx`?**
  _High betweenness centrality (0.196) - this node is a cross-community bridge._
- **Are the 17 inferred relationships involving `Settings` (e.g. with `active_model()` and `current_user()`) actually correct?**
  _`Settings` has 17 INFERRED edges - model-reasoned connections that need verification._
- **Should `domain_age.py` be split into smaller, more focused modules?**
  _Cohesion score 0.07804878048780488 - nodes in this community are weakly interconnected._