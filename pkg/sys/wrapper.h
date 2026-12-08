// Note that we are note using glibc so ideally as many of these headers as possible
// are from the linux kernel headers.

// Get rid of the glibc definitions and use the linux ones.
#define __itimerspec_defined 1
#define __timeval_defined 1
#define _SYS_TIME_H 1

#include <asm/stat.h>
#include <linux/stat.h>
#include <linux/wait.h>
#include <linux/fanotify.h>
#include <linux/inotify.h>
#include <linux/fcntl.h>
#include <linux/errno.h>
#include <linux/socket.h>
#include <linux/timex.h>
#include <linux/fs.h>
#include <linux/fuse.h>
#include <linux/gpio.h>
#include <linux/io_uring.h>
#include <linux/loop.h>
#include <linux/mman.h>
#include <linux/perf_event.h>
#include <linux/poll.h>
#include <linux/sched.h>
#include <linux/serial.h>
#include <linux/tcp.h>
#include <linux/termios.h>
#include <linux/utsname.h>
#include <linux/prctl.h>
#include <linux/capability.h>
#include <linux/netlink.h>
#include <linux/i2c.h>
#include <linux/i2c-dev.h>
#include <linux/ptp_clock.h>
#include <linux/net_tstamp.h>
#include <linux/errqueue.h>
#include <linux/sockios.h>
#include <linux/dma-heap.h>
#include <linux/dma-buf.h>
#include <linux/if_xdp.h>
#include <linux/if_ether.h>
#include <linux/if_packet.h>
#include <linux/if_link.h>
#include <linux/bpf.h>
#include <linux/ethtool.h>
#include <linux/eventpoll.h>

// Bindgen can't parse the ones in 'linux/eventpoll.h' due to the __poll_t cast 
#undef EPOLLIN
#define EPOLLIN         0x00000001
#undef EPOLLPRI 
#define EPOLLPRI        0x00000002
#undef EPOLLOUT
#define EPOLLOUT        0x00000004
#undef EPOLLERR
#define EPOLLERR        0x00000008
#undef EPOLLHUP
#define EPOLLHUP        0x00000010
#undef EPOLLNVAL
#define EPOLLNVAL       0x00000020
#undef EPOLLRDNORM
#define EPOLLRDNORM     0x00000040
#undef EPOLLRDBAND
#define EPOLLRDBAND     0x00000080
#undef EPOLLWRNORM
#define EPOLLWRNORM     0x00000100
#undef EPOLLWRBAND
#define EPOLLWRBAND     0x00000200
#undef EPOLLMSG
#define EPOLLMSG        0x00000400
#undef EPOLLRDHUP
#define EPOLLRDHUP      0x00002000
#undef EPOLLEXCLUSIVE
#define EPOLLEXCLUSIVE	(1U << 28)
#undef EPOLLWAKEUP
#define EPOLLWAKEUP	(1U << 29)
#undef EPOLLONESHOT
#define EPOLLONESHOT	(1U << 30)
#undef EPOLLET
#define EPOLLET		(1U << 31)

// #include <sys/epoll.h>
#include <dirent.h>
// #include <pthread.h>
#include <signal.h>
#include <scsi/sg.h>
#include <net/if.h>
#include <netinet/ip.h>
#include <sys/syscall.h>

struct dma_buf_sync_partial {
	__u64 flags;
	__u64 offset;
	__u64 length;
};

void bpf_attr_link_create_target_ifindex_setter(union bpf_attr* attr, __u32 value);
void bpf_attr_link_create_prog_fd_setter(union bpf_attr* attr, __u32 value);
