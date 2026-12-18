#!/usr/bin/env bash
# Retention selection for remote backups. Sourced by zhao-backup.sh and by the
# tests; defines functions only.
#
# Policy: keep every backup newer than the cutoff, plus the first backup of each
# calendar month, plus the newest one. Everything else is prunable.

# select_prunable <cutoff YYYYMMDD>
# stdin : sorted directory names such as "scheduled-20260728_023001/"
# stdout: the names that may be deleted. Names that do not match the
#         scheduled-YYYYMMDD_HHMMSS pattern are never listed.
select_prunable() {
  local cutoff="$1"

  awk -v cutoff="$cutoff" '
    /^scheduled-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]_[0-9][0-9][0-9][0-9][0-9][0-9]\/?$/ {
      name = $0
      day = substr(name, 11, 8)
      month = substr(day, 1, 6)
      names[++count] = name
      days[count] = day
      if (!(month in firstOfMonth)) {
        firstOfMonth[month] = count
      }
    }
    END {
      for (i = 1; i <= count; i++) {
        month = substr(days[i], 1, 6)
        keep = (days[i] >= cutoff) || (firstOfMonth[month] == i) || (i == count)
        if (!keep) {
          print names[i]
        }
      }
    }
  '
}
