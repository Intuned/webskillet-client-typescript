// Root program — imported first so commands can register on it.
export { program } from "./command";

// Auth commands
import "./auth.command";
import "./auth_login.command";
import "./auth_logout.command";
import "./auth_status.command";

// Run commands.
import "./start.command";
import "./result.command";
import "./run.command";
import "./cancel.command";
import "./list.command";

// Skill installation.
import "./install_skill.command";
