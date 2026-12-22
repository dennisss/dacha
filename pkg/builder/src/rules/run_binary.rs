use std::process::{Stdio, Command,};

use common::errors::*;
use file::LocalPathBuf;

use crate::proto::*;
use crate::rule::*;
use crate::target::*;
use crate::BuildConfigTarget;

pub struct RunBinary {
    attrs: RunBinaryAttrs,
}

impl RunBinary {

    fn normalize_path(&self, path: &str, context: &BuildTargetContext) -> (String, LocalPathBuf) {
        if let Some(abs_path) = path.strip_prefix("//") {
            (abs_path.to_string(), context.workspace_dir.join(abs_path))
        } else {
            (
                format!("{}/{}", context.key.label.directory, path),
                context.package_dir.join(path),
            )
        }
    }

}

impl BuildRule for RunBinary {
    type Attributes = RunBinaryAttrs;

    type Target = Self;

    fn evaluate(attributes: Self::Attributes, context: &BuildConfigTarget) -> Result<Self::Target> {
        Ok(Self { attrs: attributes })
    }
}

#[async_trait]
impl BuildTarget for RunBinary {
    fn name(&self) -> &str {
        self.attrs.name()
    }

    fn dependencies(&self) -> Result<BuildTargetDependencies> {
        // TODO: Need dependency on the program.

        Ok(BuildTargetDependencies::default())
    }

    async fn build(&self, context: &BuildTargetContext) -> Result<BuildTargetOutputs> {

        if self.attrs.args().len() < 1 {
            return Err(err_msg("At least one argument needed for run_binary()"));
        }

        let (_, bin_path) = self.normalize_path(&self.attrs.args()[0], context);

        let mut child = Command::new(bin_path)
            .args(&self.attrs.args()[1..])
            .current_dir(&context.workspace_dir.as_str()) // TODO: Normalize this for all builder subprocesses
            .stdout(Stdio::inherit())
            .stderr(Stdio::inherit())
            .spawn()?;

        let status = child.wait()?;
        if !status.success() {
            return Err(format_err!("run_binary failed: {:?}", status));
        }

        let mut outputs = BuildTargetOutputs::default();

        for out in self.attrs.outs() {
            let (output_path, source_path) = self.normalize_path(&out, context);            

            if !file::exists(&source_path).await? {
                return Err(format_err!("Source file does not exist: {}", out));
            }

            outputs.output_files.insert(
                output_path,
                BuildOutputFile {
                    location: source_path,
                },
            );
        }

        Ok(outputs)
    }
}
