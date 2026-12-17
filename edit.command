#!/bin/bash
# Double-click to open the 1000 Words Site Editor, the 1000wordsworth.com editor.
# Close this Terminal window to stop it.
cd "$(dirname "$0")" || exit 1
python3 _editor/editor.py
