/** Empties the browser-test database. Refuses any database whose name does not end in _test. */
import mongoose from 'mongoose';

const uri = process.env.MONGO_URI || '';
const name = uri ? new URL(uri).pathname.slice(1) : '';
if (!name.endsWith('_test')) {
  console.error(`Refusing to reset "${name}": the database name must end in _test`);
  process.exit(1);
}
await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
await mongoose.connection.dropDatabase();
await mongoose.disconnect();
