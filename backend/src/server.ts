import app from './app';
import { PORT } from './config/env';

app.listen(PORT, () => {
  console.log(`FinTrack backend listening on port ${PORT}`);
});
