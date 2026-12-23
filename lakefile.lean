import Lake
open Lake DSL System

require velvet from ".." / "velvet"
require LemmaScript from ".." / "LemmaScript"

package fitrace where
  packagesDir := ".." / "LemmaScript" / ".lake" / "packages"

@[default_target]
lean_lib Core where
  srcDir := "src/core"
  roots := #[`«position.types», `«position.def», `«position.proof»]
