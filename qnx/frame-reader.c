#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
int main(void) {
    int fd = open("/dev/bs-vehiclebus", O_RDONLY);
    if (fd == -1) {
        int err = errno;
        fprintf(stderr, "FIRST_READ unavailable: %s\n", strerror(err));
        return err == ENOENT ? 3 : 1;
    }
    char frame[128];
    ssize_t n;
    do { n = read(fd,frame,sizeof(frame)-1); } while (n < 0 && errno == EINTR);
    close(fd);
    if (n <= 0) { fprintf(stderr,"FIRST_READ empty or unreadable\n"); return 1; }
    frame[n] = '\0';
    printf("FIRST_READ available: %s",frame);
    return 0;
}
