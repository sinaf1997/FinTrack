import app from './app';
import { PORT } from './config/env';

const host = process.env.HOST ?? '0.0.0.0';

app.listen(PORT, host, () => {
  console.log(`FinTrack backend listening on ${host}:${PORT}`);
});
