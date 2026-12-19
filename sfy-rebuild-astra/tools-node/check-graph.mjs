import ts from "typescript";
import { assertOutsideArchive } from "./isolation.mjs";

// Excludes only limit discovery. Follow actual imports, including aliases,
// and fail before the compiler loads any archived source.
const config = ts.getParsedCommandLineOfConfigFile("tsconfig.json", {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic(diagnostic) {
    throw new Error(String(diagnostic.messageText));
  },
});
const host = ts.createCompilerHost(config.options);
const load = host.getSourceFile.bind(host);
host.getSourceFile = (file, ...args) => {
  assertOutsideArchive(file);
  return load(file, ...args);
};
const graph = ts.createProgram(config.fileNames, config.options, host);
for (const file of graph.getSourceFiles()) assertOutsideArchive(file.fileName);
