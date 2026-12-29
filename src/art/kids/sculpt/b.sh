"/c/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b --python-exit-code 1 --python "$1" -- "${@:2}" 2>&1 | grep -v "^Fra\|^Saved\|^Time\|^$\|^Blender" | tail -25
