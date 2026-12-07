# Graph Report - phishlens  (2026-12-07)

## Corpus Check
- 203 files · ~143,410 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 37 file(s) not represented in the graph (top: .mmd 9, (none) 8, .eml 8)

## Summary
- 1567 nodes · 3349 edges · 112 communities (87 shown, 25 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 168 edges (avg confidence: 0.93)
- Token cost: 61,288 input · 32,468 output

## Graph Freshness
- Built from commit: `5c74fdaa`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- common.py
- Data Repository and Profiles
- pathlib
- repository.py
- test_api.py
- Document Formatting Utilities
- synthetic.py
- UploadBox.tsx
- Frontend Auth and API
- Database Models and Session
- GitHub Actions CI
- App Lifecycle and Dependencies
- TypeScript Configuration
- webhooks.py
- Path
- Settings
- Project Scope and Design
- Model Analysis and SHAP
- analysis_service.py
- numpy
- evaluate_modern.py
- Project Documentation and Planning
- Application Settings and Webhooks
- Project Report Structure
- Vite TypeScript Environment
- source_leak_test.py
- API Auth and Scoring
- parse_cli_date
- Explainability Module Package
- Model.tsx
- Project File Inventory
- test_retention_and_cold_start.py
- Feature Expansion Report
- Test Suite Package
- Database URL Utilities
- Presentation Deck Automation
- Demo Script and Flow
- test_evaluate_modern.py
- Deployment Architecture Diagram
- Project Schedule Gantt Chart
- SHAP Explainability Diagram
- Slide Deck Documentation
- Report Chapter One Scripts
- PhishLens: one-page project brief
- test_faithfulness.py
- Training methodology and measurements
- Risks and Limitations
- client.ts
- Docker Entrypoint Script
- Report Generator Source
- Backend PowerShell Script
- test_score_members_reports_every_candidate_and_the_aggregate
- Explainability Module Initialization
- Data Ingestion Initialization
- Open manual actions
- Machine Learning Initialization
- Scoring Module Initialization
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
- test_email_verification.py
- 21 - Modern corpus evaluation plan
- pytest
- registry.py
- test_auth_supabase.py
- 8. Plan phases
- verify_supabase_token
- email_parser.py
- 14. The four-candidate protocol (2026-11-11)
- ExtractionContext
- 17. The source-leak test (2026-11-12)
- Released models
- 15. The Kaggle corpora (2026-11-12)
- 18. Operating points and calibration (2026-11-12)
- 11 - Security and privacy
- 7. Hypotheses
- 19. The candidate with the modern phishing corpus (2026-11-12)
- 9. Gate summary
- json
- behavioral_features.py
- download_datasets.py
- webhooks.py
- audit_model.py
- evaluate.py
- argparse
- DomainAgeProvider
- check_contrast.py
- training/__init__.py
- make_matplotlib_figures.py

## God Nodes (most connected - your core abstractions)
1. `Settings` - 53 edges
2. `parse_email()` - 32 edges
3. `ExtractionContext` - 31 edges
4. `analyze()` - 31 edges
5. `main()` - 28 edges
6. `main()` - 27 edges
7. `ModelBundle` - 25 edges
8. `02 - Project log: what was done, in order, and why` - 25 edges
9. `21 - Modern corpus evaluation plan` - 22 edges
10. `ProfileData` - 21 edges

## Surprising Connections (you probably didn't know these)
- `3.2 Interfaces` --references--> `Settings`  [INFERRED]
  docs/report/final-report.md → backend/app/core/config.py
- `2026-11-06 (later) - Real-corpus download, loader fix, and the first measured result` --references--> `load_dir()`  [INFERRED]
  docs/02-project-log.md → backend/training/corpus.py
- `Corpus preparation` --references--> `load_dir()`  [INFERRED]
  docs/datasets/README.md → backend/training/corpus.py
- `3. Privacy boundary` --references--> `load_mailbox()`  [INFERRED]
  docs/21-modern-corpus-evaluation-plan.md → backend/training/corpus.py
- `5. Why domain-macro FPR and a bootstrap CI` --references--> `to_score()`  [INFERRED]
  docs/21-modern-corpus-evaluation-plan.md → backend/app/scoring/risk_bands.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Literature to Methodology Specification Chain** — docs_report_01_introduction_and_literature_survey_doc, docs_report_02_problem_identification_and_objectives_doc, docs_report_03_proposed_methodology_part_1_doc [EXTRACTED 0.95]
- **PhishLens Core Detection and Explanation Pipeline** — docs_original_first_architecture_design_email_parser, docs_original_first_architecture_design_feature_extraction_engine, docs_original_first_architecture_design_shap_engine, docs_original_first_architecture_design_risk_scorer [EXTRACTED 0.95]
- **Core Architectural Decisions** — docs_decisions_adr_001_modular_monolith_adr001, docs_decisions_adr_002_inbound_email_webhook_first_gmail_api_later_adr002, docs_decisions_adr_003_shared_feature_code_for_training_and_serving_adr003, docs_decisions_adr_004_synchronous_processing_first_adr004 [EXTRACTED 1.00]
- **PhishLens Analysis and Triage Flow** — docs_04_architecture_email_parser, docs_04_architecture_feature_engine, docs_04_architecture_ml_inference, docs_04_architecture_shap_engine, docs_04_architecture_reason_engine, docs_04_architecture_risk_scorer [EXTRACTED 1.00]
- **Model Training and Synthetic Data Handling** — docs_decisions_adr_006_forwarding_prefer_attachment_adr_006, docs_decisions_adr_007_sender_history_only_from_safe_or_known_good_mail_adr_007, docs_decisions_adr_009_synthetic_generator_is_for_pipeline_testing_only_adr_009 [INFERRED 0.80]

## Communities (112 total, 25 thin omitted)

### Community 0 - "common.py"
Cohesion: 0.14
Nodes (13): extract(), _ext(), extract(), clip(), count_hits(), log1p(), split_host(), FeatureResult (+5 more)

### Community 1 - "Data Repository and Profiles"
Cohesion: 0.07
Nodes (24): test_a_corrupt_encoded_word_subject_does_not_raise(), test_a_date_outside_the_platform_range_is_dropped_not_raised(), test_a_display_name_starting_with_a_dot_is_dropped(), test_a_normal_display_name_is_kept(), test_a_sender_with_only_punctuation_keeps_the_address(), test_a_sender_without_an_address_is_rejected(), test_build_message_drops_a_row_without_the_fields_a_message_needs(), test_build_message_keeps_the_headers_the_row_carries() (+16 more)

### Community 2 - "pathlib"
Cohesion: 0.16
Nodes (8): test_parse_message_date(), test_process_corpus_filters_and_masks(), download_phishing_pot(), _fetch(), main(), parse_message_date(), process_corpus(), _sha256()

### Community 3 - "repository.py"
Cohesion: 0.13
Nodes (13): UserAlias, utc_now(), delete_analysis(), get_or_create_alias(), load_profile(), load_sender_profile(), purge_expired(), save_profile() (+5 more)

### Community 4 - "test_api.py"
Cohesion: 0.13
Nodes (11): token_for(), test_auth_required_and_users_are_isolated(), test_baseline_builds_history_and_high_risk_does_not_pollute_it(), test_health_is_reachable_without_the_api_prefix(), test_inline_forward_is_analysed(), test_legitimate_mail_is_low(), test_list_detail_features_delete(), test_phishing_is_scored_high_with_verified_reasons() (+3 more)

### Community 5 - "Document Formatting Utilities"
Cohesion: 0.07
Nodes (12): build_reasons(), fallback_reason(), Reason, Rule, _evidence(), test_bands_and_scores(), test_behaviour_reason_suppressed_on_cold_start(), test_fallback_reason_is_generic_and_makes_no_specific_claim() (+4 more)

### Community 6 - "synthetic.py"
Cohesion: 0.33
Nodes (9): _build_msg(), build_samples(), DictDomainAge, _filler(), _legit_message(), _phish_message(), _rand_domain(), Sender (+1 more)

### Community 7 - "UploadBox.tsx"
Cohesion: 0.40
Nodes (5): Props, SAMPLE_EMAILS, UploadBox(), handleFile(), loadSample()

### Community 8 - "Frontend Auth and API"
Cohesion: 0.08
Nodes (26): B(), BORDER, BORDERS, caption(), cellParas(), cite(), d, F() (+18 more)

### Community 9 - "Database Models and Session"
Cohesion: 0.07
Nodes (34): devDependencies, jsdom@^31.0.0, @playwright/test@^1.65.0, @testing-library/jest-dom@^7.0.1, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.8, @types/react@^18.3.12, @types/react-dom@^18.3.1 (+26 more)

### Community 10 - "GitHub Actions CI"
Cohesion: 0.07
Nodes (31): PhishLens Project, Modular Monolith Architecture, Inbound Webhook Endpoint, ADR-001: Modular Monolith, ADR-002: Inbound Email Webhook First, ADR-003: Shared Feature Code for Training and Serving, ADR-004: Synchronous Processing First, ADR-005: Template-based explanations, no LLM in v1 (+23 more)

### Community 11 - "App Lifecycle and Dependencies"
Cohesion: 0.10
Nodes (29): delete_analysis(), _detail(), forwarding_info(), get_analysis(), get_features(), list_analyses(), model_info(), my_alias() (+21 more)

### Community 12 - "TypeScript Configuration"
Cohesion: 0.10
Nodes (17): NullDomainAge, ham_sources(), test_load_dir_accepts_extensionless_hash_named_files(), test_load_dir_reads_mbox_next_to_loose_files(), test_load_mailbox_excludes_sent_drafts_and_chat(), test_load_mailbox_filters_spam_and_trash(), campaign_key(), _gmail_labels() (+9 more)

### Community 13 - "webhooks.py"
Cohesion: 0.11
Nodes (14): active_model(), get_settings(), sync_model_version(), get_engine(), _normalize_url(), health(), health_alias(), lifespan() (+6 more)

### Community 14 - "Path"
Cohesion: 0.12
Nodes (12): test_activation_keeps_the_previous_model_servable_when_the_copy_fails(), test_activation_restores_the_previous_model_when_the_final_rename_fails(), test_activation_swaps_the_candidate_in_and_keeps_the_previous(), test_phish_leakage_compares_archive_files_not_dates(), test_phish_leakage_fails_closed_for_a_model_without_file_provenance(), test_phish_leakage_matches_a_corpus_recorded_by_digest(), test_phish_leakage_matches_a_prefixed_source_list(), test_training_activates_only_when_asked() (+4 more)

### Community 15 - "Settings"
Cohesion: 0.13
Nodes (14): Settings, purge_expired(), _store_raw(), delete_raw_email(), purge_raw_emails(), store_raw_email(), _write_local(), test_the_api_base_is_derived_from_the_jwks_url() (+6 more)

### Community 16 - "Project Scope and Design"
Cohesion: 0.13
Nodes (24): Self-Review, BandBar(), EvidencePanel(), FeatureTable(), sortContributions(), GROUP_LABEL, groupLabel(), ReasonCard() (+16 more)

### Community 17 - "Model Analysis and SHAP"
Cohesion: 0.10
Nodes (28): Task 6: Frontend API and auth foundation, Task 7: App shell, routes, and shared overlays, App(), RequireAuth(), useSession(), AppShell(), profileLink, referenceLinks (+20 more)

### Community 18 - "analysis_service.py"
Cohesion: 0.16
Nodes (13): Base, EmailRaw, Explanation, FeatureValue, ModelVersion, new_id(), SenderProfile, contributions() (+5 more)

### Community 19 - "numpy"
Cohesion: 0.10
Nodes (18): _groups(), test_aggregate_rules_combine_calibrated_probabilities(), test_candidate_set_covers_the_documented_models(), test_grouped_split_is_70_20_10_of_groups(), test_mcnemar_counts_only_the_disagreements(), test_temporal_split_is_70_20_10_of_groups(), aggregate(), fit_and_evaluate() (+10 more)

### Community 20 - "evaluate_modern.py"
Cohesion: 0.10
Nodes (25): to_score(), test_ham_summary_breaks_down_auth_and_flagged_domains(), test_parse_date_accepts_rfc2822_and_rejects_garbage(), date_range(), in_window(), parse_date(), _band_counts(), _binary_metrics() (+17 more)

### Community 21 - "Project Documentation and Planning"
Cohesion: 0.10
Nodes (20): VITE_SUPABASE_ANON_KEY, VITE_SUPABASE_URL, build, env_file, environment, ports, volumes, args (+12 more)

### Community 22 - "Application Settings and Webhooks"
Cohesion: 0.30
Nodes (3): PhishLens documentation index, 6. Conclusion, PhishLens Overview

### Community 23 - "Project Report Structure"
Cohesion: 0.11
Nodes (20): defaults, runs-on, steps, run, defaults, runs-on, steps, jobs (+12 more)

### Community 24 - "Vite TypeScript Environment"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+10 more)

### Community 25 - "source_leak_test.py"
Cohesion: 0.11
Nodes (18): ablation(), _blocks(), build_matrices(), _cache_path(), cross_corpus_fpr(), featurise_format(), run(), source_report() (+10 more)

### Community 26 - "API Auth and Scoring"
Cohesion: 0.11
Nodes (17): Approaches considered, Architecture, Builder-check resolutions, Constraints, Data, Frontend surface, Gmail path (stretch), Goals (+9 more)

### Community 27 - "parse_cli_date"
Cohesion: 0.15
Nodes (10): test_cli_date_reports_a_malformed_value_instead_of_crashing(), test_ham_leakage_is_distinct_for_a_different_mailbox_file(), test_ham_leakage_treats_a_file_inside_the_trained_directory_as_the_same_source(), test_leakage_check_detects_overlap_clear_and_unknown(), test_parse_cli_date_treats_naive_input_as_utc(), parse_cli_date(), _cli_date(), ham_leakage() (+2 more)

### Community 28 - "Explainability Module Package"
Cohesion: 0.09
Nodes (23): 02 - Project log: what was done, in order, and why, 0. Starting point, 10. Auth, deployment, and frontend foundation, 11. CORS hardening, browser smoke test, and submission docs, 1. Architecture design  - DONE, 2026-11-06 (deployment) - Branches merged, frontend live on Vercel, Supabase provisioned, 2026-11-06 (later) - Real-corpus download, loader fix, and the first measured result, 2026-11-10 - Feature expansion, retrained model, and parameter documentation (+15 more)

### Community 29 - "Model.tsx"
Cohesion: 0.31
Nodes (5): fmt(), ModelPage(), fullModel, Health, ModelInfo

### Community 30 - "Project File Inventory"
Cohesion: 0.14
Nodes (13): Global Constraints, PhishLens Mini-Project Delivery Plan, Review Focus, Task 10: Settings, login, and status, Task 11: Vercel frontend deployment, Task 12: End-to-end smoke and submission docs, Task 1: Supabase schema and RLS verification, Task 2: Real-data evaluation pipeline (+5 more)

### Community 31 - "test_retention_and_cold_start.py"
Cohesion: 0.42
Nodes (10): Analysis, get_sessionmaker(), init_db(), delete_analysis(), _save_case(), _settings(), test_delete_other_user_case_fails_and_file_survives(), test_delete_removes_children_and_file() (+2 more)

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

### Community 37 - "test_evaluate_modern.py"
Cohesion: 0.09
Nodes (22): _sample(), test_activation_refuses_a_personal_data_model_without_acknowledgement(), test_date_range_counts_undated_messages(), test_fpr_with_ci_is_deterministic_for_a_fixed_seed(), test_fpr_with_ci_macro_is_unweighted_domain_mean(), test_guard_leakage_blocks_overlap_and_unknown_provenance(), test_in_window_keeps_dated_messages_and_drops_undated(), test_probability_bins_skip_empty_bins_and_report_observed_rates() (+14 more)

### Community 38 - "Deployment Architecture Diagram"
Cohesion: 0.17
Nodes (12): 01 Project Overview, Email Parser, Feature Extraction Engine, ML Inference, Reason Engine, Risk Scorer, SHAP Explainer Engine, Analysis Service Pipeline (+4 more)

### Community 39 - "Project Schedule Gantt Chart"
Cohesion: 0.15
Nodes (13): Artefacts, Corpus, Known gaps, Model under evaluation, Per-group ablation (65 features, XGBoost), Promoted serving model (measured the same way), Real-Corpus Evaluation (measured), Reproducing (+5 more)

### Community 40 - "SHAP Explainability Diagram"
Cohesion: 0.21
Nodes (8): clear_cache(), clear_cache(), client(), make_client(), _make(), model_dir(), _reset_caches(), test_forwarding_endpoint_is_configured_only_with_a_real_domain_and_a_secret()

### Community 41 - "Slide Deck Documentation"
Cohesion: 0.14
Nodes (14): 12 - Deployment, Current frontend deployment, Current Supabase project, Docker Compose, Docker on Windows, Email verification, Hosting options (provider not fixed), Inbound email - giving the bot a real address (+6 more)

### Community 42 - "Report Chapter One Scripts"
Cohesion: 0.20
Nodes (9): `backend/app/` - FastAPI service, `backend/data/sample_emails/`, `backend/tests/`, `backend/training/` and `backend/scripts/`, `docs/`, File inventory, Other, Repository root (+1 more)

### Community 43 - "PhishLens: one-page project brief"
Cohesion: 0.14
Nodes (14): Data on disk, PhishLens: one-page project brief, Run it locally (Windows), The four-candidate protocol (2026-11-11), The Kaggle corpora (2026-11-12), The number that matters, and the catch, The numbers a triage tool is judged on (2026-11-12), The source-leak test (2026-11-12) (+6 more)

### Community 44 - "test_faithfulness.py"
Cohesion: 0.13
Nodes (12): band_of(), cited_features(), deletion_check(), reference_values(), stability_check(), _score(), test_a_saturated_score_reports_that_the_test_cannot_say_anything(), test_reformatting_the_message_does_not_change_the_verdict() (+4 more)

### Community 45 - "Training methodology and measurements"
Cohesion: 0.08
Nodes (25): test_model_endpoint(), operating_points(), 10. What is NOT tested, 11. The commands, 1. The question the review raised, 2. Which features carry the leak, 3. The modern phishing corpus, 4. The split (+17 more)

### Community 46 - "Risks and Limitations"
Cohesion: 0.36
Nodes (4): dup_para(), setc(), setp(), shape()

### Community 47 - "client.ts"
Cohesion: 0.11
Nodes (23): `frontend/`, api, ApiError, apiFetch(), ApiInit, authHeaders(), AuthContext, AuthValue (+15 more)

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
Cohesion: 0.11
Nodes (15): test_score_members_reports_every_candidate_and_the_aggregate(), predict_proba(), Aggregation, Approaches considered, Artifacts, Candidates, Design, `evaluate_modern.py` (+7 more)

### Community 52 - "Explainability Module Initialization"
Cohesion: 0.29
Nodes (7): 13 - Testing and evaluation, Automated tests (`cd backend && python -m pytest -q`) - 121 passing, 1 skipped, Evaluation experiments (to run on REAL data), Frontend, Modern-mail operating points and calibration, Real-data evaluation harness, What not to claim

### Community 53 - "Data Ingestion Initialization"
Cohesion: 0.33
Nodes (6): 16 - Demo script, Before the session (do the day before, not in the room), Closing (30 seconds), Demo flow, Fallbacks, Questions to expect

### Community 54 - "Open manual actions"
Cohesion: 0.67
Nodes (3): 1. Test against a non-Gmail provider mailbox (e.g., Microsoft 365 / Exchange), Already handled - do not redo, Open manual actions

### Community 55 - "Machine Learning Initialization"
Cohesion: 0.33
Nodes (6): 5.1 Deliverables, 5.2 Planned measurable targets (to be validated, not results), 5.3 Expected contributions, 5.4 Impact (SDG 9: targets 9.1, 9.c, 9.5), 5.5 Anticipated limitations and future work, 5. Expected outcomes

### Community 56 - "Scoring Module Initialization"
Cohesion: 0.18
Nodes (9): dependencies, react@^18.3.1, react-dom@^18.3.1, react-router-dom@^6.28.0, @supabase/supabase-js@^2.46.0, SessionProvider(), renderShell(), savedTheme (+1 more)

### Community 57 - "Tests Module Initialization"
Cohesion: 0.33
Nodes (5): buildCommand, framework, outputDirectory, rewrites, $schema

### Community 58 - "User Study Objectives"
Cohesion: 0.40
Nodes (4): Ablation (XGBoost, drop one feature group), Held-out test set (uncalibrated models), Selected model after isotonic calibration (test), Training report

### Community 59 - "Database ER Diagram"
Cohesion: 0.40
Nodes (4): Implemented Items, PhishLens Frontend Refinement and Defect Resolution Report, Summary of Work, Verification

### Community 60 - "06 - Frontend design"
Cohesion: 0.50
Nodes (4): 06 - Frontend design, Next UI work, Screens, Screenshots (captured from the running app)

### Community 61 - "Project Gantt Chart"
Cohesion: 0.67
Nodes (3): 15 - Risks and limitations, Known limitations of v0.1 (honest list), Project risks

### Community 83 - "test_email_verification.py"
Cohesion: 0.22
Nodes (8): _alias_rows(), _headers(), supabase_client(), test_confirmed_at_also_counts_as_verified(), test_unconfigured_supabase_is_503_not_a_pass(), test_unreachable_supabase_is_503_not_a_pass(), test_unverified_account_cannot_get_an_alias(), test_verified_account_gets_an_alias()

### Community 84 - "21 - Modern corpus evaluation plan"
Cohesion: 0.14
Nodes (14): 10. Decision log and open questions, 11. Status, 12. What would change the plan, 13. Re-plan after the failed P2 gate (2026-11-11), 16. How to reproduce, 1. Purpose and scope, 20. Multi-model evaluation (added 2026-12-07), 21 - Modern corpus evaluation plan (+6 more)

### Community 85 - "pytest"
Cohesion: 0.21
Nodes (4): test_wildcard_origin_is_rejected(), release_model(), supabase_config(), test_rls_hides_other_users_case()

### Community 86 - "registry.py"
Cohesion: 0.24
Nodes (3): load_model_dir(), main(), test_training_writes_a_candidate_model_and_provenance_without_activating()

### Community 87 - "test_auth_supabase.py"
Cohesion: 0.56
Nodes (6): _auth(), test_expired_token_returns_401(), test_missing_subject_returns_401(), test_valid_token_returns_user_rows(), test_wrong_audience_returns_401(), _token()

### Community 88 - "8. Plan phases"
Cohesion: 0.25
Nodes (8): 8. Plan phases, P0 - Loaders, metrics, and tests, P1 - Clean baseline, P2 - Auth-blind ablation, P3 - Retrain and calibrate a candidate, P4 - Candidate gates, P5 - Promote or stop, P6 - Documentation and privacy cleanup

### Community 89 - "verify_supabase_token"
Cohesion: 0.33
Nodes (4): _get_jwks_client(), verify_supabase_token(), test_unconfigured_supabase_returns_401(), test_principal_carries_the_identity_the_token_proves()

### Community 90 - "email_parser.py"
Cohesion: 0.18
Nodes (14): Attachment, _attachments(), _auth_results(), _body_parts(), _build(), _extract_links(), _inline_forward(), Link (+6 more)

### Community 91 - "14. The four-candidate protocol (2026-11-11)"
Cohesion: 0.29
Nodes (7): 14.1 The split, 14.2 What the numbers say, 14.3 Which gates pass, and by how much, 14.4 The demo-sample gate, and what the fixtures had to become, 14.5 What each side of the failure tells us, 14.6 The promotion decision, 14. The four-candidate protocol (2026-11-11)

### Community 92 - "ExtractionContext"
Cohesion: 0.22
Nodes (16): ExtractionContext, extract_all(), featurise_65(), sample(), feats(), _history(), test_attachment_features(), test_behaviour_detects_changes_for_known_sender() (+8 more)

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

### Community 101 - "json"
Cohesion: 0.34
Nodes (13): audit(), mailbox_domains(), main(), _mailbox(), test_a_clean_model_directory_passes(), test_a_gzipped_leak_is_found(), test_a_leaked_email_address_fails_the_audit(), test_a_leaked_sender_domain_fails_the_audit() (+5 more)

### Community 102 - "behavioral_features.py"
Cohesion: 0.24
Nodes (8): cosine_distance(), extract(), style_vector(), update_profile(), registered_domain(), scale_days(), extract(), domain_of()

### Community 103 - "download_datasets.py"
Cohesion: 0.26
Nodes (11): build_manifest(), download_dataset(), _existing_for(), _extract_archive(), _fetch(), _has_emails(), _is_corpus_file(), _iter_email_files() (+3 more)

### Community 104 - "webhooks.py"
Cohesion: 0.16
Nodes (3): inbound(), _read_body(), get_db()

### Community 105 - "audit_model.py"
Cohesion: 0.20
Nodes (4): _decodings(), mailbox_subject_tokens(), _project_vocabulary(), main()

### Community 106 - "evaluate.py"
Cohesion: 0.23
Nodes (7): test_evaluation_no_cwd_reports(), test_evaluation_rejects_missing_corpora(), test_evaluation_uses_grouped_split(), _write_fixtures(), main(), metrics(), run_evaluation()

### Community 107 - "argparse"
Cohesion: 0.21
Nodes (3): main(), phish_sources(), main()

### Community 108 - "DomainAgeProvider"
Cohesion: 0.20
Nodes (8): DomainAgeProvider, 03 - Plan and roadmap, Definition of done (per increment), Increments, Indicative 16-week plan (matches report Fig. 8), Open decisions & completed infrastructure, Strategy, Task checklist

### Community 109 - "check_contrast.py"
Cohesion: 0.42
Nodes (7): composite(), hex_rgb(), luminance(), main(), parse_tokens(), ratio(), resolve()

## Knowledge Gaps
- **29 isolated node(s):** `phishlens-backend`, `Inbound Webhook Endpoint`, `/api/baseline`, `test_api`, `/api/model` (+24 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 688 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `02 - Project log: what was done, in order, and why` connect `Explainability Module Package` to `App Lifecycle and Dependencies`, `Application Settings and Webhooks`, `Path`?**
  _High betweenness centrality (0.219) - this node is a cross-community bridge._
- **Are the 22 inferred relationships involving `Settings` (e.g. with `delete_analysis()` and `forwarding_info()`) actually correct?**
  _`Settings` has 22 INFERRED edges - model-reasoned connections that need verification._
- **What connects `phishlens-backend`, `Inbound Webhook Endpoint`, `/api/baseline` to the rest of the system?**
  _29 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `common.py` be split into smaller, more focused modules?**
  _Cohesion score 0.14015151515151514 - nodes in this community are weakly interconnected._
- **Why does `apiFetch()` connect `client.ts` to `Project Scope and Design`, `Explainability Module Package`?**
  _High betweenness centrality (0.175) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `ExtractionContext` (e.g. with `extract()` and `extract()`) actually correct?**
  _`ExtractionContext` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `Data Repository and Profiles` be split into smaller, more focused modules?**
  _Cohesion score 0.07342995169082125 - nodes in this community are weakly interconnected._