use common::errors::*;

#[derive(Default, Debug)]
pub struct InterfaceQueueStats {
    pub num_tx_queues: usize,
    pub num_rx_queues: usize,
}

impl InterfaceQueueStats {
    pub fn lookup(dev_name: &str) -> Result<Self> {
        /* 
        Notes:
        - ioctl(SIOCETHTOOL) with ETHTOOL_GCHANNELS does not work on all interfaces
        - RTM_GETLINK only returns the max number of queues and not the current number

        so just reading from /sys/ is the most foolproof way to get the active queue count.
        */

        // /sys/class/net/enp4s0/queues/

        let mut num_tx_queues = 0;
        let mut num_rx_queues = 0;

        for entry in file::read_dir(format!("/sys/class/net/{}/queues/", dev_name))? {
            if entry.name().starts_with("tx-") {
                num_tx_queues += 1;
            }
            if entry.name().starts_with("rx-") {
                num_rx_queues += 1;
            }
        }

        Ok(Self {
            num_tx_queues,
            num_rx_queues
        })


        /*
        unsafe { 
            // Open an arbitrary socket.
            let fd = sys::socket(
                sys::AddressFamily::AF_INET,
                sys::SocketType::SOCK_DGRAM,
                sys::SocketFlags::SOCK_CLOEXEC,
                sys::SocketProtocol::UDP,
            )?;

            let mut req = Box::new(sys::bindings::ifreq::default());
            req.ifr_ifrn.ifrn_name[0..dev_name.as_bytes().len()].copy_from_slice(core::mem::transmute(dev_name.as_bytes()));

            // TODO: Pin this.
            let mut channels = Box::new(sys::bindings::ethtool_channels::default());
            channels.cmd = sys::bindings::ETHTOOL_GCHANNELS;
            req.ifr_ifru.ifru_data = core::mem::transmute::<&sys::bindings::ethtool_channels, _>(&channels);


            sys::ioctl(*fd, sys::bindings::SIOCETHTOOL, core::mem::transmute::<&sys::bindings::ifreq, _>(&req))?;

            Ok(Self {
                num_tx_queues: channels.tx_count as usize,
                num_rx_queues: channels.rx_count as usize,
            })
        }
        */
    }
}
