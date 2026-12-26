from multiprocessing import reduction

from val_scout.export import checks


def test_workers_can_be_resolved_from_their_module() -> None:
    for name in ("_scan_file", "_claim_share"):
        worker = getattr(checks, name)
        reference = reduction.ForkingPickler.dumps(worker)
        assert reduction.ForkingPickler.loads(reference) is worker
