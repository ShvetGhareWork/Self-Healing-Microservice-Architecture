package com.example.watcher.model;

/**
 * The possible outcomes of the Decision Engine evaluation.
 * Each outcome has clear semantics that prevent ambiguous interpretation.
 */
public enum DecisionOutcome {

    /** No anomaly detected — no recovery action required. */
    NORMAL,

    /** Anomaly detected but insufficient persistence — collecting more evidence. */
    OBSERVE,

    /** Anomaly is persistent and the service is eligible for automatic recovery. */
    AUTO_HEAL_ELIGIBLE,

    /** Recovery requires human operator approval due to service criticality or transaction state. */
    HUMAN_APPROVAL_REQUIRED,

    /** Recovery is suppressed due to cooldown, rate limit, or duplicate incident. */
    SUPPRESSED,

    /** Insufficient data, inference failure, or uncertain service state prevents a safe decision. */
    UNKNOWN_OR_UNSAFE
}
