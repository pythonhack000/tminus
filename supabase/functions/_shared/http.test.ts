import { redactToken } from './http';

describe('redactToken', () => {
  it('hides a Google API key', () => {
    expect(redactToken(`gemini 400: key ${'AIza' + 'x'.repeat(35)} is invalid`)).toBe('gemini 400: key <key> is invalid');
  });

  it('hides the bot token in a file URL', () => {
    expect(redactToken('error sending request for url (https://api.telegram.org/file/bot123:AAx-y_z/voice/f.oga)'))
      .toBe('error sending request for url (https://api.telegram.org/file/bot<token>/voice/f.oga)');
  });
});
