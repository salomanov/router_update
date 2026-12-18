import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "core"))
import api as grouter_api


class TestServiceDiscoveryAndStatus(unittest.TestCase):
    def setUp(self):
        grouter_api.invalidate_caches()

    def test_tailscale_deduplication_and_core_protection(self):
        fake_scripts = [
            "S00swap",
            "S06tailscale",
            "S06tailscaled",
            "S10cron",
            "S51dropbear",
            "S51nfqws2",
            "S80lighttpd",
            "S80mosquitto",
            "S90router-api",
            "S95opds",
            "S96agybot",
            "S96ttyd",
            "S97cloudpub",
            "S98ipsets",
            "S98thermo_logger",
            "S98thr316d_logger",
            "S99sing-box",
            "S99tg-ws-proxy",
            "S99tuya-mqtt-calibrator",
            "S99usque",
            "S99ytggc",
        ]
        with mock.patch("os.listdir", return_value=fake_scripts), \
             mock.patch("os.path.isfile", return_value=True), \
             mock.patch("os.path.exists", side_effect=lambda p: p in (
                 "/opt/etc/lighttpd/conf.d/90-nfqws-ui.conf",
                 "/opt/etc/init.d/S80lighttpd",
             )), \
             mock.patch.object(grouter_api, "get_process_status", return_value=False):
            svcs = grouter_api.discover_services(force=True)

        self.assertIn("tailscale", svcs)
        self.assertNotIn("tailscaled", svcs)
        self.assertIn("nfqws2-ui", svcs)
        self.assertEqual(svcs["nfqws2-ui"]["port"], 8090)
        for expected in (
            "router-api", "cron", "swap", "agybot", "cloudpub",
            "thermo_logger", "thr316d_logger", "ipsets", "ytggc", "sing-box", "opds"
        ):
            self.assertIn(expected, svcs, f"Missing service {expected}")
            self.assertFalse(svcs[expected]["custom"], f"{expected} should not be custom")

        # Self-uninstall protection
        for protected in ("router-api", "cron", "swap", "ipsets", "ytggc", "dropbear", "nfqws2", "tailscale"):
            self.assertTrue(svcs[protected]["is_core"], f"{protected} must be is_core=True")

    def test_nfqws2_ui_not_falsely_detected_without_vhost(self):
        with mock.patch("os.listdir", return_value=["S80lighttpd"]), \
             mock.patch("os.path.isfile", return_value=True), \
             mock.patch("os.path.exists", return_value=False), \
             mock.patch.object(grouter_api, "get_process_status", return_value=True):
            svcs = grouter_api.discover_services(force=True)
        self.assertIn("nfqws-web", svcs)
        self.assertNotIn("nfqws2-ui", svcs)
        self.assertNotIn("stubby", svcs)

    def test_oneshot_status_dispatch(self):
        with mock.patch.object(grouter_api, "get_oneshot_status", return_value="running") as m:
            st = grouter_api.get_service_status("/opt/etc/init.d/S99ytggc", None, None, "ytggc")
            self.assertEqual(st, "running")
            m.assert_called_once_with("ytggc")

    def test_web_app_js_no_action_btn_on_anchor(self):
        app_js = (REPO_ROOT / "web" / "app.js").read_text(encoding="utf-8")
        self.assertIn("web-open-btn", app_js)
        self.assertNotIn('target="_blank" class="btn btn-secondary btn-xs action-btn"', app_js)
        self.assertIn("zemidala/nfqws2-ui", app_js)
        self.assertIn("SagerNet/sing-box", app_js)
        self.assertIn("grouter_version", app_js)

    def test_kostya_scripts_and_version_reading(self):
        kostya_scripts = ["S00swap", "S52amneziawg", "S90router-api", "S99ai-ipset", "S99ytggc"]
        with mock.patch("os.listdir", return_value=kostya_scripts), \
             mock.patch("os.path.isfile", return_value=True), \
             mock.patch("os.path.exists", return_value=False), \
             mock.patch.object(grouter_api, "get_process_status", return_value=False):
            svcs = grouter_api.discover_services(force=True)
        self.assertIn("ipsets", svcs)
        self.assertFalse(svcs["ipsets"]["custom"])
        self.assertEqual(svcs["ipsets"]["status_check"], "ipsets")
        self.assertIn("amneziawg", svcs)
        self.assertFalse(svcs["amneziawg"]["custom"])
        self.assertTrue(bool(grouter_api.APP_VERSION))

        with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as tf:
            tf.write('# demo\n__version__ = "1.2.3"\n')
            tmp_path = tf.name
        try:
            self.assertEqual(grouter_api.read_script_version(tmp_path), "1.2.3")
        finally:
            os.remove(tmp_path)


if __name__ == "__main__":
    unittest.main()
