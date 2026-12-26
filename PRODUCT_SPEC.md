# Zaban | زبان — product specification v0.1

This document describes the intended product. See [development status](DEVELOPMENT_STATUS.md) for what is implemented and verified.

Private invitation-only Persian learning PWA for heritage speakers and beginners. North star: independent reading and writing, comfortable conversational Tehrani Persian, increasingly sophisticated vocabulary and authentic news comprehension. Never conflate recognition with production or colloquial with incorrect.

## Learner journey

Invitation -> friendly device chooser (iPhone/Android/desktop), animated Add to Home Screen instructions, skip option -> authentication -> independent placement by alphabet, reading, spelling, speaking, listening, register, receptive and productive vocabulary. Onboarding never interrupts subsequent authenticated sessions. Home: daily goal, current lesson, review count, streak, freezes, gems, XP. Learn: levels, units, milestones and prerequisites with preview and test-out. Review: due/weak/mistakes, recall before reveal, modality-specific FSRS. Explore: stories, permitted news/user-pasted material, tap words for contextual definition and pronunciation, save word, comprehension, short speaking/listening tasks, optional AI tutor. Profile: analytics, monthly held-out assessments, calendar, notifications, data export/deletion.

## Learning engine

Fixed, reviewed concept graph with approximately 80 units/400 objectives eventually; initially 24 seed lessons. Independent skills: script recognition, contextual forms, reading, spelling, writing, listening, speaking, receptive/expressive vocabulary, register and grammar. Early multiple choice introduces material; typed/recorded recall and delayed success demonstrate mastery. Separate FSRS cards per concept x modality. Due reviews, recent errors, weak prerequisites, new content, advanced oral maintenance. AI generates schema-validated targeted content, never grants progress directly. Avoid wasting fluent heritage speakers' time on beginner oral content. Distinguish spoken Tehran from standard Persian; teach letter shape, joining, omitted vowels, homophones, orthography, half spaces. Meaning, spelling and register separately graded; accept alternate valid phrasing for meaning tasks; strict spelling tasks do not erase errors. Monthly unfamiliar assessments, not certified proficiency.

## Exercise contract

letter identification, letter-sound, contextual forms, word matching/assembly, sentence assembly, typed translation, dictation, read aloud, spoken translation/recall, blank, spelling correction, register conversion, reading/listening comprehension, open-ended speaking, paragraph writing, article summary, handwriting self-check (later validated recognition). Each has stable ID, skill, target concepts, modality, register, prompt, options if needed, answer(s), rationale, optional audio, difficulty. Raw mic files transient by default; transcripts assess content, not authoritative pronunciation. Cached audio keyed by exact text/voice/model/register. Native review of content/speech before launch.

## Gamification

Qualifying completed lesson/review earns streak; daily minutes adjustable 5–60. Freeze max 3, automatic use on missed civil days, no XP for freezes, no double consumption; no learning cap/hearts. XP/gems from meaningful practice, milestones, calendar, weekly personalized targets; travel mode, optional recovery later. Forecast notification times from local civil timezone; initial daily plus two configurable follow-ups, suppression if qualifying goal fulfilled; quiet hours, pause, permission and subscription management, deep links.

## Admin

Invite/revoke, suspend/reactivate, account limits, aggregate analytics, curriculum and content draft/review/publish/retire, generation jobs, audio preview/regenerate, flags, notification logs, spending controls, audit, export/backups. Private learner responses not exposed by default. No self-registration; roles enforced server-side, not UI. No real credentials or external deployment without approval.

## Acceptance

Cross-device progress, RLS isolation, invitation single-use, suspension, deterministic/AI valid variants, FSRS per modality, reliable first-attempt tracking, idempotent submissions/freezes/notifications, time zone/DST/quiet hours, iPhone microphone and installed web push, secure key/budget enforcement, reviewed educational content, backup restore. Cached practice offline with explicit synchronization, no secret or private cross-account cache.

## Frictionless daily practice (required)

The primary Start/Continue action must automatically initiate placement on first sign-in, resume the unfinished session at its exact position, or construct the next learner-specific practice session. Scheduled recall, newly saved vocabulary, past errors, weaker competencies and appropriately challenging new material appear automatically; optional manual sections must never be mandatory. Separate oral comprehension from dictation accuracy. Independent baseline and evolving mastery per account and modality. A learner with strong Tehrani speech starts with tougher oral practice and foundational script/spelling; a beginner follows a different path. Do not claim pronunciation measurement from self-ratings. After seed exhaustion, keep relevant retrieval available, and (only once AI is configured and budget approved) generate validated new content continuously rather than require manual curriculum navigation. Avoid falsely labeling recycled practice as new material.
