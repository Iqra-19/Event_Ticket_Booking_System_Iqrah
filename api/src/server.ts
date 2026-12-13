// Server entry point: loads environment variables from .env and starts listening on PORT (default 3000).

import 'dotenv/config';
import { app } from './app.ts';

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log('API listening on port ' + port));
