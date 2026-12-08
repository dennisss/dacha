#include "wrapper.h"

void bpf_attr_link_create_target_ifindex_setter(union bpf_attr* attr, __u32 value) {
    attr->link_create.target_ifindex = value;
}

void bpf_attr_link_create_prog_fd_setter(union bpf_attr* attr, __u32 value) {
    attr->link_create.prog_fd = value;
}