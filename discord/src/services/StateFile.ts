import fs from 'fs';
import path from 'path';

/**
 * What the bot remembers between restarts, one small JSON file per service.
 *
 * Beside the project rather than in dist/, which the build deletes outright.
 * Losing a file costs a memory, never the bot: a missing or broken one reads
 * as "nothing saved" and the service starts from the API.
 */
export class StateFile<T> {
    private readonly file: string;

    constructor(name: string) {
        this.file = path.resolve(__dirname, '../..', `.${name}-state.json`);
    }

    public read(): T | null {
        try {
            if (!fs.existsSync(this.file)) return null;

            const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));

            return typeof parsed === 'object' && parsed !== null ? parsed as T : null;
        } catch (error) {
            console.warn(`⚠️ [StateFile] could not read ${this.file}:`, error instanceof Error ? error.message : error);

            return null;
        }
    }

    public write(value: T): void {
        try {
            fs.writeFileSync(this.file, JSON.stringify(value, null, 2));
        } catch (error) {
            console.warn(`⚠️ [StateFile] could not write ${this.file}:`, error instanceof Error ? error.message : error);
        }
    }
}
