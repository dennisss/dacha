use common::errors::*;
use file::project_path;
use crypto::hasher::Hasher;
use crypto::sha256::SHA256Hasher;


const BUILD_ID_SIZE: usize = 8;


pub struct MCUFirmwareContainer {
    pub flash: Vec<u8>,
    pub build_id: u64
}

impl MCUFirmwareContainer {
    pub async fn read() -> Result<Self> {
        let mut elf_data = file::read(project_path!("dist/pkg/vision/mocap/pps_divider.elf")).await?;

        let raw_flash = Self::get_flash_data(&elf_data)?;

        /*
        {
            let expected = file::read(project_path!("dist/pkg/vision/mocap/pps_divider.bin")).await?;
            assert_eq!(&expected, &raw_flash);
        }
        */

        let build_id = {
            let mut hasher = SHA256Hasher::default();
            hasher.update(&raw_flash);
            let hash = hasher.finish();
            *array_ref![hash, 0, BUILD_ID_SIZE]
        };

        let build_id_pos = Self::build_id_symbol_location(&elf_data)?;

        // Should be initially zeroed out.
        assert_eq!(&elf_data[build_id_pos..(build_id_pos + BUILD_ID_SIZE)], &[0u8; BUILD_ID_SIZE]);

        elf_data[build_id_pos..(build_id_pos + BUILD_ID_SIZE)].copy_from_slice(&build_id);

        // Re-generate image with embedded build id
        let flash = Self::get_flash_data(&elf_data)?;


        Ok(Self {
            flash,
            build_id: u64::from_le_bytes(build_id)
        })
    }

    fn build_id_symbol_location(elf_data: &[u8]) -> Result<usize> {
        let elf = elf::ELF::parse(elf_data)?;

        let (_, sym) = elf.symbols()?.into_iter().find(|(name, _)| name == "g_build_id")
            .ok_or_else(|| err_msg("Failed to find build_id symbol"))?;

        let (start, end) = elf.symbol_file_range(&sym);

        assert_eq!(end - start, BUILD_ID_SIZE as u64);
        Ok(start as usize)
    }

    fn get_flash_data(elf_data: &[u8]) -> Result<Vec<u8>> {
        let elf = elf::ELF::parse(elf_data)?;

        let mut flash = vec![];

        for (program_i, program_header) in elf.program_headers.iter().enumerate() {
            if program_header.typ != 1 {
                // PT_LOAD
                continue;
            }

            flash.extend_from_slice(elf.program_data(program_i));
        }
        
        Ok(flash)
    }
}
