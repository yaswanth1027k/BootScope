/* A delayed QNX pathname backed by one explicitly synthetic telemetry frame. */
#include <sys/iofunc.h>
#include <sys/dispatch.h>
#include <sys/resmgr.h>
#include <errno.h>
#include <stdint.h>
#include <string.h>
#include "delay.h"

static const char frame[] = "source=fixture speed_kph=0 sequence=1\n";
static int read_frame(resmgr_context_t *ctp, io_read_t *msg, iofunc_ocb_t *ocb) {
    int status = iofunc_read_verify(ctp, msg, ocb, NULL);
    if (status != EOK) return status;
    if ((msg->i.xtype & _IO_XTYPE_MASK) != _IO_XTYPE_NONE) return ENOSYS;
    if (ocb->offset < 0) return EINVAL;
    if ((uint64_t)ocb->offset >= sizeof(frame)-1) {
        _IO_SET_READ_NBYTES(ctp, 0);
        return _RESMGR_NPARTS(0);
    }
    size_t offset = (size_t)ocb->offset;
    size_t bytes = sizeof(frame)-1-offset;
    size_t requested = _IO_READ_GET_NBYTES(msg);
    if (bytes > requested) bytes = requested;
    _IO_SET_READ_NBYTES(ctp, bytes);
    ocb->offset += bytes;
    return _RESMGR_PTR(ctp, frame+offset, bytes);
}

int main(int argc, char **argv) {
    if (argc != 2 || delay_argument(argv[1]) != 0) return EXIT_FAILURE;
    dispatch_t *dispatch = dispatch_create_channel(-1, DISPATCH_FLAG_NOLOCK);
    if (!dispatch) { perror("dispatch_create_channel"); return EXIT_FAILURE; }
    resmgr_connect_funcs_t connect;
    resmgr_io_funcs_t io;
    resmgr_attr_t settings = {0};
    iofunc_attr_t attribute;
    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &connect, _RESMGR_IO_NFUNCS, &io);
    io.read = read_frame;
    iofunc_attr_init(&attribute, S_IFNAM | 0444, NULL, NULL);
    attribute.nbytes = sizeof(frame)-1;
    if (resmgr_attach(dispatch, &settings, "/dev/bs-vehiclebus", _FTYPE_ANY, 0,
                      &connect, &io, &attribute) == -1) {
        perror("resmgr_attach"); return EXIT_FAILURE;
    }
    dispatch_context_t *ctx = dispatch_context_alloc(dispatch);
    if (!ctx) { perror("dispatch_context_alloc"); return EXIT_FAILURE; }
    for (;;) {
        dispatch_context_t *next = dispatch_block(ctx);
        if (!next) {
            if (errno == EINTR) continue;
            perror("dispatch_block"); return EXIT_FAILURE;
        }
        ctx = next;
        dispatch_handler(ctx);
    }
}
