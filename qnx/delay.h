#ifndef BOOTSCOPE_DELAY_H
#define BOOTSCOPE_DELAY_H
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static int delay_argument(const char *arg) {
    char *end;
    errno = 0;
    long ms = strtol(arg, &end, 10);
    if (errno || end == arg || *end != '\0' || ms < 0 || ms > 86400000L) {
        fprintf(stderr, "Expected milliseconds from 0 to 86400000\n");
        return -1;
    }
    struct timespec remaining = {ms / 1000, (ms % 1000) * 1000000L};
    while (nanosleep(&remaining, &remaining) == -1) {
        if (errno != EINTR) { perror("nanosleep"); return -1; }
    }
    return 0;
}
#endif
