import json
import sqlite3

import httpx
from PySide6.QtCore import QThread, QTimer, Signal, Slot
from PySide6.QtWidgets import (
    QApplication,
    QLabel,
    QLineEdit,
    QPlainTextEdit,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from . import core


class Operation(QThread):
    output = Signal(str)

    def __init__(self, action, parent):
        super().__init__(parent)
        self.action = action

    def run(self):
        try:
            self.output.emit(json.dumps(self.action(), indent=2))
        except (ValueError, httpx.HTTPError, OSError, sqlite3.Error) as error:
            self.output.emit(f"Could not complete operation: {error}")


class AgentWindow(QWidget):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Zyphrate Agent")
        self.resize(620, 490)
        self.worker = None
        self.monitoring = False
        layout = QVBoxLayout(self)
        layout.addWidget(QLabel("Measurement origin"))
        self.origin = QLineEdit(core.DEFAULT_SERVER)
        layout.addWidget(self.origin)
        self.speed = QPushButton("Run 24 MiB speed test")
        self.speed.clicked.connect(lambda: self.measure("speed"))
        layout.addWidget(self.speed)
        self.local = QPushButton("Show local interface information")
        self.local.clicked.connect(lambda: self.run(core.interfaces))
        layout.addWidget(self.local)
        self.monitor = QPushButton("Start 60-second monitoring")
        self.monitor.clicked.connect(self.toggle)
        layout.addWidget(self.monitor)
        self.display = QPlainTextEdit()
        self.display.setReadOnly(True)
        layout.addWidget(self.display)
        self.timer = QTimer(self)
        self.timer.setInterval(60_000)
        self.timer.timeout.connect(lambda: self.measure("probe"))

    def toggle(self):
        self.monitoring = not self.monitoring
        self.monitor.setText(
            "Pause monitoring" if self.monitoring else "Start 60-second monitoring"
        )
        if self.monitoring:
            self.timer.start()
            self.measure("probe")
        else:
            self.timer.stop()

    def measure(self, kind):
        origin = self.origin.text()

        def action():
            base = core.checked_url(origin)
            with core.new_client() as client, core.database() as db:
                result = (
                    core.speed(client, base, 24)
                    if kind == "speed"
                    else core.probe(client, base)
                )
                core.store(db, result, kind)
                return result

        self.run(action)

    def run(self, action):
        if self.worker and self.worker.isRunning():
            return
        worker = Operation(action, self)
        self.worker = worker

        worker.output.connect(self.display.setPlainText)
        worker.finished.connect(self.complete)
        self.speed.setEnabled(False)
        self.local.setEnabled(False)
        worker.start()

    @Slot()
    def complete(self):
        worker = self.worker
        self.worker = None
        self.speed.setEnabled(True)
        self.local.setEnabled(True)
        if worker:
            worker.deleteLater()

    def closeEvent(self, event):
        if self.worker and self.worker.isRunning():
            self.display.setPlainText(
                "A measurement is still running. Close this window after it finishes."
            )
            event.ignore()
            return
        self.timer.stop()
        super().closeEvent(event)


def main():
    application = QApplication([])
    window = AgentWindow()
    window.show()
    return application.exec()
