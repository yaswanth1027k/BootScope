#include "delay.h"
int main(int argc, char **argv) {
    return argc == 2 && delay_argument(argv[1]) == 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}
