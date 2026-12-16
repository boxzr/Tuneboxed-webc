# every picture on the site. About 20 minutes on a laptop, then: python pack.py
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; r(){ "$B" -b -P shots.py -- "$@" 2>&1 </dev/null | grep -E "^SHOT|^LOOP|Error|\.py\""; }
r hero herom & r pose_rules pose_faq pose_streamers pose_winners pose_about pose_song icon_party icon_bracket btn frame f_votes f_combo f_ko f_share end kits; wait
