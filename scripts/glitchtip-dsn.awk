$1 == "GLITCHTIP_ADMIN" { print "GlitchTip login: " $2 " / " $3 }
$1 == "GLITCHTIP_PROJECT" && $2 == "api" { print "SENTRY_DSN=http://" $4 "@glitchtip:8000/" $3 }
$1 == "GLITCHTIP_PROJECT" && $2 == "web" { print "VITE_SENTRY_DSN=http://" $4 "@localhost:7450/" $3 }
