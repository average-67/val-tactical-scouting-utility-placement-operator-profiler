from val_scout.schemas.enums import ErrorCode

CLIP = 64  # a client's input comes back in `params`: never in full


class ApiError(Exception):
    def __init__(self, code: ErrorCode, status: int, **params: str | int) -> None:
        super().__init__(code)
        self.code = code
        self.status = status
        self.params = {k: v[:CLIP] if isinstance(v, str) else v for k, v in params.items()}


class NotFound(ApiError):
    def __init__(self, code: ErrorCode, **params: str | int) -> None:
        super().__init__(code, 404, **params)


class InvalidInput(ApiError):
    def __init__(self, code: ErrorCode, **params: str | int) -> None:
        super().__init__(code, 422, **params)
