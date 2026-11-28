#!/bin/bash
# Smoke test of the EduDesk API rules. Usage: docs/smoke.sh [base-url]   (API must be running on a fresh DB)
B=${1:-http://127.0.0.1:5060}; ok=0; fail=0
d() { date -u -d "+$1 day" +%F; }
tok() { curl -s -X POST $B/api/auth/login -H 'content-type: application/json' -d "{\"email\":\"$1@edudesk.demo\",\"password\":\"Demo@12345\"}" | sed -E 's/.*"token":"([^"]+)".*/\1/'; }
call() { curl -s -w '\n%{http_code}' -X "$1" "$B/api/$2" -H "Authorization: Bearer $3" -H 'content-type: application/json' ${4:+-d "$4"}; }
expect() { code=$(echo "$3" | tail -1); if [ "$code" = "$2" ]; then ok=$((ok+1)); echo "PASS $1"; else fail=$((fail+1)); echo "FAIL $1 (got $code, want $2): $(echo "$3" | head -1 | cut -c1-140)"; fi; }
has() { if echo "$3" | head -1 | grep -q "$2"; then ok=$((ok+1)); echo "PASS $1"; else fail=$((fail+1)); echo "FAIL $1: $(echo "$3" | head -1 | cut -c1-200)"; fi; }
jget() { echo "$1" | head -1 | python3 -c "import sys,json; d=json.load(sys.stdin); print($2)"; }
A=$(tok admin); K=$(tok instructor); D=$(tok instructor2)
expect "wrong password" 401 "$(curl -s -w '\n%{http_code}' -X POST $B/api/auth/login -H 'content-type: application/json' -d '{"email":"admin@edudesk.demo","password":"nope"}')"
expect "instructor cannot add a student" 403 "$(call POST students $K '{"name":"X","email":"x@x.com"}')"
S=$(call POST students $A '{"name":"Test Student","phone":"010","email":"test.student@example.com"}'); expect "admin adds student" 200 "$S"; SID=$(jget "$S" "d['id']")
expect "duplicate student email" 409 "$(call POST students $A '{"name":"Again","email":"TEST.student@example.com"}')"
has "instructor sees only own courses" '"code":"PY-101"' "$(call GET courses $K)"
expect "instructor cannot open other's course" 403 "$(call GET courses/1 $K)"
expect "instructor opens own course" 200 "$(call GET courses/2 $K)"
expect "enroll in finished course" 400 "$(call POST enrollments $A "{\"courseId\":7,\"studentId\":$SID}")"
expect "already enrolled" 409 "$(call POST enrollments $A '{"courseId":1,"studentId":1}')"
expect "instructor cannot enroll" 403 "$(call POST enrollments $K "{\"courseId\":3,\"studentId\":$SID}")"
expect "bad course form (time)" 400 "$(call POST courses $A "{\"code\":\"T-0\",\"title\":\"t\",\"fee\":100,\"capacity\":5,\"start\":\"$(d 1)\",\"end\":\"$(d 70)\",\"weekday\":0,\"startTime\":\"7pm\",\"durationMin\":60,\"instructorId\":2}")"
expect "instructor cannot add course" 403 "$(call POST courses $K "{\"code\":\"T-0\",\"title\":\"t\",\"fee\":100,\"capacity\":5,\"start\":\"$(d 1)\",\"end\":\"$(d 70)\",\"weekday\":0,\"startTime\":\"19:00\",\"durationMin\":120,\"instructorId\":2}")"
expect "admin adds Sunday course" 200 "$(call POST courses $A "{\"code\":\"T-1\",\"title\":\"Sunday test\",\"fee\":1000,\"capacity\":5,\"start\":\"$(d 1)\",\"end\":\"$(d 70)\",\"weekday\":0,\"startTime\":\"19:00\",\"durationMin\":120,\"instructorId\":2}")"
expect "duplicate course code" 409 "$(call POST courses $A "{\"code\":\"T-1\",\"title\":\"x\",\"fee\":1000,\"capacity\":5,\"start\":\"$(d 1)\",\"end\":\"$(d 70)\",\"weekday\":1,\"startTime\":\"19:00\",\"durationMin\":120,\"instructorId\":2}")"
has "instructor time clash rejected" 'already teaches T-1' "$(call POST courses $A "{\"code\":\"T-2\",\"title\":\"x\",\"fee\":1000,\"capacity\":5,\"start\":\"$(d 1)\",\"end\":\"$(d 70)\",\"weekday\":0,\"startTime\":\"20:00\",\"durationMin\":60,\"instructorId\":2}")"
has "student schedule clash rejected (Sunday 18:00 vs 19:00)" 'Schedule clash with ENG-B1' "$(call POST enrollments $A '{"courseId":9,"studentId":1}')"
expect "first payment above fee rejected" 400 "$(call POST enrollments $A "{\"courseId\":5,\"studentId\":$SID,\"payment\":99999}")"
E=$(call POST enrollments $A "{\"courseId\":5,\"studentId\":$SID,\"payment\":1000}"); expect "enroll with first payment" 200 "$E"; EID=$(jget "$E" "d['id']")
has "payment over balance rejected (balance 500)" 'more than the balance' "$(call POST enrollments/$EID/payments $A '{"amount":501}')"
expect "pay the balance" 200 "$(call POST enrollments/$EID/payments $A '{"amount":500}')"
expect "pay again after full" 400 "$(call POST enrollments/$EID/payments $A '{"amount":1}')"
has "withdraw before start refunds everything paid" '"refunded":1500' "$(call POST enrollments/$EID/withdraw $A)"
expect "withdraw twice rejected" 400 "$(call POST enrollments/$EID/withdraw $A)"
E=$(call POST enrollments $A "{\"courseId\":4,\"studentId\":$SID,\"payment\":1000}"); EID=$(jget "$E" "d['id']")
has "withdraw in the first 14 days refunds half" '"refunded":500' "$(call POST enrollments/$EID/withdraw $A)"
E=$(call POST enrollments $A "{\"courseId\":3,\"studentId\":$SID,\"payment\":500}"); EID=$(jget "$E" "d['id']")
has "withdraw after 14 days refunds nothing" '"refunded":0' "$(call POST enrollments/$EID/withdraw $A)"
S2=$(call POST students $A '{"name":"Full Test","email":"full.test@example.com"}'); S2ID=$(jget "$S2" "d['id']")
expect "fill the last seat of PY-101" 200 "$(call POST enrollments $A "{\"courseId\":2,\"studentId\":$SID}")"
has "full course rejected" 'The course is full' "$(call POST enrollments $A "{\"courseId\":2,\"studentId\":$S2ID}")"
R=$(call GET courses/2 $K); LAST=$(jget "$R" "d['classDays'][-1]"); ENR=$(jget "$R" "[r['enrollmentId'] for r in d['roster'] if r['status']=='Active'][0]")
NEXT=$(date -u -d "$LAST +14 day" +%F); OFF=$(date -u -d "$LAST +1 day" +%F)
expect "attendance on a non-class day rejected" 400 "$(call POST courses/2/attendance $K "{\"date\":\"$OFF\",\"marks\":[{\"enrollmentId\":$ENR,\"present\":true}]}")"
expect "attendance for a future class rejected" 400 "$(call POST courses/2/attendance $K "{\"date\":\"$NEXT\",\"marks\":[{\"enrollmentId\":$ENR,\"present\":true}]}")"
expect "other instructor cannot take attendance" 403 "$(call POST courses/2/attendance $D "{\"date\":\"$LAST\",\"marks\":[{\"enrollmentId\":$ENR,\"present\":true}]}")"
expect "mark for a student of another course rejected" 400 "$(call POST courses/2/attendance $K "{\"date\":\"$LAST\",\"marks\":[{\"enrollmentId\":1,\"present\":true}]}")"
expect "take attendance" 200 "$(call POST courses/2/attendance $K "{\"date\":\"$LAST\",\"marks\":[{\"enrollmentId\":$ENR,\"present\":true}]}")"
call POST courses/2/attendance $K "{\"date\":\"$LAST\",\"marks\":[{\"enrollmentId\":$ENR,\"present\":false}]}" > /dev/null
has "re-submitting overwrites the mark" "\"enrollmentId\":$ENR,\"present\":false" "$(call GET "courses/2/attendance?date=$LAST" $K)"
has "instructor does not see money" '"collected":null' "$(call GET dashboard $K)"
has "admin sees collected" '"collected":[0-9]' "$(call GET dashboard $A)"
echo "passed=$ok failed=$fail"
