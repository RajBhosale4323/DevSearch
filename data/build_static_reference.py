#!/usr/bin/env python3
"""Compatibility entry point for the Python-only static reference builder.

Use `python3 data/build_python_reference.py` to rebuild the app-facing
Python 3.15.3 index. The preserved `data/reference.sqlite` is read-only and is
never changed by this command.
"""
from build_python_reference import main

if __name__ == "__main__":
    raise SystemExit(main())
