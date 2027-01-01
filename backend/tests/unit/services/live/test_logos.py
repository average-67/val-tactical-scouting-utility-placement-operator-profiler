from val_scout.services.live.logos import Logos


def test_a_team_has_the_address_of_each_logo_on_the_logo_host() -> None:
    logos = Logos("https://assets.example")
    assert logos.of("2game-gc") == {
        "logo": "https://assets.example/logos/val/2game-gc.avif",
        "logo_dark": "https://assets.example/logos/val/2game-gc.dark.avif",
    }
    assert logos.of("nobody") == {"logo": None, "logo_dark": None}


def test_without_a_logo_host_no_team_has_one() -> None:
    assert Logos().of("2game-gc") == {"logo": None, "logo_dark": None}
