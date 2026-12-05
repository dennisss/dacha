#[macro_use]
extern crate common;

use common::errors::*;

// TODO: Also should parse the ".BPF" section and autogenerate map creation calls based on type info.

const MAPS_SECTION: &'static str = ".maps";

const R_BPF_64_64: u64 = 1;

pub fn compile(elf_data: &[u8]) -> Result<String> {

    let elf = elf::ELF::parse(elf_data)?;

    let symbols = elf.symbols()?;

    let program_section_idx = elf.find_section_by_name("xdp")?.unwrap();
    let mut program_data = elf.section_data(program_section_idx).to_vec();

    let rel_section_idx = elf.find_section_by_name(".relxdp")?.unwrap();
    let rel_section = elf.section_data(rel_section_idx);

    let mut fd_names = vec![];

    for rel in rel_section.chunks(16) {
        // Decoding a Elf64_Rel struct
        // TODO: Check endian used
        let r_offset = u64::from_le_bytes(*array_ref![rel, 0, 8]);
        let r_info = u64::from_le_bytes(*array_ref![rel, 8, 8]);

        let r_sym = (r_info >> 32) as usize;
        let r_type = r_info & 0xFFFFFFFF;

        if r_type != R_BPF_64_64 {
            return Err(err_msg("Unsupported bpf relocation type"));
        }

        let symbol_name = &symbols[r_sym].0;
        let symbol = &symbols[r_sym].1;
        let symbol_section = elf.section_name(symbol.section_index as usize)?;

        if symbol_section != MAPS_SECTION {
            return Err(err_msg("Expected symbol to be a map."));
        }

        let fd_idx = {
            if let Some(idx) = fd_names.iter().position(|n| n == symbol_name) {
                idx
            } else {
                fd_names.push(symbol_name.clone());
                fd_names.len() - 1
            }
        };

        let instr = unsafe {
            core::mem::transmute::<*mut u8, &mut sys::bindings::bpf_insn>(
                program_data.as_mut_ptr().add(r_offset as usize))
        };

        instr.set_src_reg(sys::bindings::BPF_PSEUDO_MAP_IDX as u8);
        instr.imm = fd_idx as i32;
    }

    let out = format!("::sys::BpfStaticBinary {{ instructions: &{:?}, fd_names: &{:?}  }}", program_data, fd_names);

    Ok(out)
}