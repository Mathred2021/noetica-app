"""
Unit tests for the core memory model.
Run: pytest backend/tests/test_memory_model.py -v
"""

import math
import pytest
from app.services.memory_model import (
    calculate_retrievability,
    calculate_elg,
    calculate_memory_value,
    calculate_priority,
    calculate_next_review_interval,
    determine_rq,
    update_memory_state,
    select_retrieval_level,
    select_context,
    initialize_seed,
    MemoryState,
)


class TestRetrievability:
    """Test R(t) = (1 + t/(w×S))^(-1)"""

    def test_fresh_memory_high_r(self):
        """Just reviewed → R should be high."""
        r = calculate_retrievability(stability=1.0, days_elapsed=0.1)
        assert r > 0.95

    def test_old_memory_low_r(self):
        """Long time since review → R should be low."""
        r = calculate_retrievability(stability=0.5, days_elapsed=30)
        assert r < 0.3

    def test_higher_stability_slower_decay(self):
        """Higher S → slower forgetting."""
        r_low = calculate_retrievability(stability=0.5, days_elapsed=7)
        r_high = calculate_retrievability(stability=3.0, days_elapsed=7)
        assert r_high > r_low

    def test_adjustment_factor_effect(self):
        """Higher adjustment (faster forgetter) → lower R."""
        r_normal = calculate_retrievability(1.0, 5, adjustment_factor=1.0)
        r_fast = calculate_retrievability(1.0, 5, adjustment_factor=1.5)
        assert r_fast < r_normal

    def test_r_bounded(self):
        """R should always be in [0, 1]."""
        r1 = calculate_retrievability(0.1, 365)
        r2 = calculate_retrievability(100, 0.01)
        assert 0 <= r1 <= 1
        assert 0 <= r2 <= 1

    def test_zero_stability_handled(self):
        """S=0 should not crash."""
        r = calculate_retrievability(0.0, 5)
        assert 0 <= r <= 1


class TestELG:
    """Test Expected Learning Gain peaks at R ≈ 0.6-0.75."""

    def test_elg_zero_at_extremes(self):
        """ELG should be near zero at R≈0 and R≈1."""
        elg_low = calculate_elg(0.05, 1.0, 0.3)
        elg_high = calculate_elg(0.98, 1.0, 0.3)
        assert elg_low < 0.05
        assert elg_high < 0.05

    def test_elg_peaks_in_middle(self):
        """ELG should peak around R=0.6-0.75."""
        elg_30 = calculate_elg(0.30, 1.0, 0.3)
        elg_70 = calculate_elg(0.70, 1.0, 0.3)
        elg_95 = calculate_elg(0.95, 1.0, 0.3)
        assert elg_70 > elg_30
        assert elg_70 > elg_95

    def test_elg_positive(self):
        """ELG should always be non-negative."""
        for r in [0.1, 0.3, 0.5, 0.7, 0.9]:
            elg = calculate_elg(r, 1.0, 0.3)
            assert elg >= 0


class TestMemoryValue:
    """Test Memory Value calculation."""

    def test_maximum_value(self):
        """All signals present → V_norm = 1.0."""
        v = calculate_memory_value(
            source_type="PERSONAL_NOTE",
            importance_tag="ACTIONABLE",
            has_generative_attempt=True,
            successful_recalls=3,
            failed_recalls=0,
        )
        assert v == 1.0

    def test_minimum_value(self):
        """No signals + failure pattern → V_norm = 0.0."""
        v = calculate_memory_value(
            source_type="QUOTE",
            importance_tag=None,
            has_generative_attempt=False,
            successful_recalls=0,
            failed_recalls=5,
        )
        assert v == 0.0

    def test_value_range(self):
        """V_norm should always be in [0, 1]."""
        for st in ["PERSONAL_NOTE", "QUOTE", "REPHRASED_IDEA"]:
            for tag in [None, "ACTIONABLE"]:
                v = calculate_memory_value(st, tag, True, 1, 0)
                assert 0 <= v <= 1


class TestDetermineRQ:
    """Test RQ determination with Writing Requirement."""

    def test_writing_requirement_enforced(self):
        """Free Recall without writing → RQ capped at 0.3."""
        rq = determine_rq(
            wrote_something=False,
            self_rating="FULL",
            retrieval_level=3
        )
        assert rq == 0.3  # NOT 1.0

    def test_writing_requirement_not_for_cued(self):
        """Cued Recall without writing → normal RQ."""
        rq = determine_rq(
            wrote_something=False,
            self_rating="FULL",
            retrieval_level=2
        )
        assert rq == 1.0

    def test_full_recall_with_writing(self):
        """Free Recall with writing + FULL → RQ = 1.0."""
        rq = determine_rq(
            wrote_something=True,
            self_rating="FULL",
            retrieval_level=3
        )
        assert rq == 1.0

    def test_misconception(self):
        """Wrote something but rated NONE → misconception."""
        rq = determine_rq(
            wrote_something=True,
            self_rating="NONE",
            retrieval_level=3
        )
        assert rq == -0.1


class TestUpdateMemoryState:
    """Test memory state updates after review."""

    def test_success_increases_stability(self):
        """Successful recall → S increases."""
        state = MemoryState(stability=1.0, difficulty=0.3)
        updated = update_memory_state(state, rq=1.0, r_at_review=0.7)
        assert updated.stability > 1.0
        assert updated.successful_recalls == 1

    def test_fail_preserves_stability(self):
        """Total fail → S unchanged (Storage Strength preserved)."""
        state = MemoryState(stability=2.0, difficulty=0.3)
        updated = update_memory_state(state, rq=0.0, r_at_review=0.3)
        assert updated.stability == 2.0
        assert updated.difficulty > 0.3
        assert updated.failed_recalls == 1

    def test_misconception_decreases_stability(self):
        """Misconception → S decreases (memory corrupted)."""
        state = MemoryState(stability=2.0, difficulty=0.3)
        updated = update_memory_state(state, rq=-0.1, r_at_review=0.5)
        assert updated.stability < 2.0  # S × 0.7 = 1.4
        assert updated.stability == pytest.approx(1.4, abs=0.01)

    def test_maturity_after_6_successes(self):
        """6 consecutive successes + S>4 → mature."""
        state = MemoryState(stability=5.0, difficulty=0.1)
        for _ in range(6):
            state = update_memory_state(state, rq=1.0, r_at_review=0.7)
        assert state.is_mature is True

    def test_difficulty_bounds(self):
        """D should stay in [0.05, 0.95]."""
        state = MemoryState(stability=1.0, difficulty=0.90)
        for _ in range(10):
            state = update_memory_state(state, rq=0.0, r_at_review=0.3)
        assert state.difficulty <= 0.95

        state2 = MemoryState(stability=1.0, difficulty=0.10)
        for _ in range(10):
            state2 = update_memory_state(state2, rq=1.0, r_at_review=0.7)
        assert state2.difficulty >= 0.05


class TestRetrievalLevel:
    """Test retrieval level selection."""

    def test_first_review_is_cued(self):
        assert select_retrieval_level(0, None, 0.8, False, False) == 2

    def test_after_fail_is_cued(self):
        assert select_retrieval_level(3, 0.0, 0.6, False, False) == 2

    def test_return_session_is_cued(self):
        assert select_retrieval_level(5, 0.8, 0.7, False, True) == 2

    def test_normal_is_free(self):
        assert select_retrieval_level(3, 0.8, 0.7, False, False) == 3

    def test_mature_high_r_is_elaborative(self):
        assert select_retrieval_level(8, 1.0, 0.9, True, False) == 4


class TestInitialization:
    """Test seed initialization."""

    def test_personal_note_higher_s0(self):
        s_personal, _ = initialize_seed("PERSONAL_NOTE")
        s_quote, _ = initialize_seed("QUOTE")
        assert s_personal > s_quote

    def test_default_difficulty(self):
        _, d = initialize_seed("PERSONAL_NOTE")
        assert d == 0.3
