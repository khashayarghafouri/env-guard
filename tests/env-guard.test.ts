/**
 * Tests for env-guard
 *
 * These tests verify that the checkEnv, checkEnvWithType, and loadEnvFile
 * functions correctly handle validation and .env file loading.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { checkEnv, checkEnvWithType, EnvKey, loadEnvFile } from '../src/index';

const originalConsoleError = console.error;
const originalConsoleLog = console.log;
const originalExit = process.exit;

describe('checkEnv', () => {
  let consoleErrorSpy: jest.SpyInstance;
  let consoleLogSpy: jest.SpyInstance;
  let exitSpy: jest.SpyInstance;

  beforeEach(() => {
    delete process.env.TEST_VAR_1;
    delete process.env.TEST_VAR_2;
    delete process.env.TEST_VAR_3;

    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
    exitSpy = jest.spyOn(process, 'exit').mockImplementation((code?: string | number | null) => {
      throw new Error(`process.exit(${code})`);
    });
  });

  afterEach(() => {
    console.error = originalConsoleError;
    console.log = originalConsoleLog;
    process.exit = originalExit;

    delete process.env.TEST_VAR_1;
    delete process.env.TEST_VAR_2;
    delete process.env.TEST_VAR_3;
  });

  it('should log success message when all environment variables exist', () => {
    process.env.TEST_VAR_1 = 'value1';
    process.env.TEST_VAR_2 = 'value2';

    const result = checkEnv(['TEST_VAR_1', 'TEST_VAR_2']);

    expect(result).toBe(true);
    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining('All env variables are set ✅')
    );
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('should log error and exit when a single environment variable is missing', () => {
    process.env.TEST_VAR_1 = 'value1';

    expect(() => {
      checkEnv(['TEST_VAR_1', 'TEST_VAR_2']);
    }).toThrow('process.exit(1)');

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Missing env: TEST_VAR_2')
    );
    expect(consoleLogSpy).not.toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('should log errors for all missing environment variables', () => {
    expect(() => {
      checkEnv(['TEST_VAR_1', 'TEST_VAR_2', 'TEST_VAR_3']);
    }).toThrow('process.exit(1)');

    expect(consoleErrorSpy).toHaveBeenCalledTimes(3);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('should handle empty array of keys', () => {
    const result = checkEnv([]);

    expect(result).toBe(true);
    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining('All env variables are set ✅')
    );
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('should detect empty string as missing variable', () => {
    process.env.TEST_VAR_1 = '';

    expect(() => {
      checkEnv(['TEST_VAR_1']);
    }).toThrow('process.exit(1)');

    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});

describe('checkEnvWithType', () => {
  let consoleErrorSpy: jest.SpyInstance;
  let consoleLogSpy: jest.SpyInstance;
  let exitSpy: jest.SpyInstance;

  beforeEach(() => {
    delete process.env.TEST_VAR_1;
    delete process.env.TEST_VAR_2;
    delete process.env.TEST_NUMBER;
    delete process.env.TEST_BOOLEAN;
    delete process.env.TEST_STRING;

    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
    exitSpy = jest.spyOn(process, 'exit').mockImplementation((code?: string | number | null) => {
      throw new Error(`process.exit(${code})`);
    });
  });

  afterEach(() => {
    console.error = originalConsoleError;
    console.log = originalConsoleLog;
    process.exit = originalExit;

    delete process.env.TEST_VAR_1;
    delete process.env.TEST_VAR_2;
    delete process.env.TEST_NUMBER;
    delete process.env.TEST_BOOLEAN;
    delete process.env.TEST_STRING;
  });

  it('should log success when all environment variables exist and are valid', () => {
    process.env.TEST_VAR_1 = 'value1';
    process.env.TEST_NUMBER = '42';
    process.env.TEST_BOOLEAN = 'true';

    const keys: EnvKey[] = [
      { key: 'TEST_VAR_1' },
      { key: 'TEST_NUMBER', type: 'number' },
      { key: 'TEST_BOOLEAN', type: 'boolean' }
    ];

    const result = checkEnvWithType(keys);

    expect(result).toBe(true);
    expect(consoleLogSpy).toHaveBeenCalledWith(
      expect.stringContaining('All env variables are set and valid ✅')
    );
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('should reject invalid number type', () => {
    process.env.TEST_NUMBER = 'not-a-number';

    expect(() => {
      checkEnvWithType([{ key: 'TEST_NUMBER', type: 'number' }]);
    }).toThrow('process.exit(1)');

    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('should reject invalid boolean type', () => {
    process.env.TEST_BOOLEAN = 'yes';

    expect(() => {
      checkEnvWithType([{ key: 'TEST_BOOLEAN', type: 'boolean' }]);
    }).toThrow('process.exit(1)');

    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});

describe('loadEnvFile', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-guard-'));
    delete process.env.TEST_ENV_FILE_VAR;
    delete process.env.EXISTING_VAR;
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    delete process.env.TEST_ENV_FILE_VAR;
    delete process.env.EXISTING_VAR;
  });

  it('should load variables from a .env file', () => {
    const envFile = path.join(tempDir, '.env');
    fs.writeFileSync(envFile, 'TEST_ENV_FILE_VAR=loaded\n# comment\n');

    loadEnvFile(envFile);

    expect(process.env.TEST_ENV_FILE_VAR).toBe('loaded');
  });

  it('should strip inline comments and export prefixes', () => {
    const envFile = path.join(tempDir, '.env');
    fs.writeFileSync(envFile, 'export INLINE_COMMENT=hello # world\nQUOTED="keep # hash"\n');

    loadEnvFile(envFile);

    expect(process.env.INLINE_COMMENT).toBe('hello');
    expect(process.env.QUOTED).toBe('keep # hash');
  });

  it('should not overwrite existing environment variables', () => {
    const envFile = path.join(tempDir, '.env');
    process.env.EXISTING_VAR = 'from-shell';
    fs.writeFileSync(envFile, 'EXISTING_VAR=from-file\n');

    loadEnvFile(envFile);

    expect(process.env.EXISTING_VAR).toBe('from-shell');
  });

  it('should exit when the env file does not exist', () => {
    const exitSpy = jest.spyOn(process, 'exit').mockImplementation((code?: string | number | null) => {
      throw new Error(`process.exit(${code})`);
    });

    expect(() => {
      loadEnvFile(path.join(tempDir, 'missing.env'));
    }).toThrow('process.exit(1)');

    exitSpy.mockRestore();
  });
});
