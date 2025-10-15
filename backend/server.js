const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const { Sequelize, DataTypes, Op } = require("sequelize");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ------------------------------------
// Database Setup
// ------------------------------------
const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: "showroom.db",
});

// ------------------------------------
// Models
// ------------------------------------
const Car = sequelize.define("Car", {
  brand: { type: DataTypes.STRING, allowNull: false },
  model: { type: DataTypes.STRING, allowNull: false },
  year: { type: DataTypes.INTEGER, allowNull: false },
  price: { type: DataTypes.FLOAT, allowNull: false },
  status: { type: DataTypes.ENUM("available", "sold"), defaultValue: "available" },
});

const Buyer = sequelize.define("Buyer", {
  name: { type: DataTypes.STRING, allowNull: false },
  contact: { type: DataTypes.STRING, allowNull: false },
  date_of_purchase: { type: DataTypes.DATE, allowNull: true },
});

const Transaction = sequelize.define("Transaction", {
  sale_price: { type: DataTypes.FLOAT, allowNull: false },
  date: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

// Relationships
Buyer.hasMany(Transaction);
Transaction.belongsTo(Buyer);

Car.hasMany(Transaction);
Transaction.belongsTo(Car);

Car.belongsTo(Buyer, { foreignKey: "buyer_id", allowNull: true });

// ------------------------------------
// Routes
// ------------------------------------

// Root
app.get("/", (req, res) => {
  res.send("🚗 Car Showroom Backend with Filters is running!");
});

// ----- Car Routes -----
app.post("/cars", async (req, res) => {
  try {
    const car = await Car.create(req.body);
    res.status(201).json(car);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

//  FILTERS & SEARCH
app.get("/cars", async (req, res) => {
  const { brand, status, minPrice, maxPrice, year } = req.query;

  const filters = {};

  if (brand) filters.brand = { [Op.like]: `%${brand}%` };
  if (status) filters.status = status;
  if (year) filters.year = year;
  if (minPrice || maxPrice) {
    filters.price = {};
    if (minPrice) filters.price[Op.gte] = parseFloat(minPrice);
    if (maxPrice) filters.price[Op.lte] = parseFloat(maxPrice);
  }

  try {
    const cars = await Car.findAll({ where: filters });
    res.json(cars);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single car
app.get("/cars/:id", async (req, res) => {
  const car = await Car.findByPk(req.params.id);
  car ? res.json(car) : res.status(404).json({ error: "Car not found" });
});

// Update car
app.put("/cars/:id", async (req, res) => {
  const car = await Car.findByPk(req.params.id);
  if (!car) return res.status(404).json({ error: "Car not found" });
  await car.update(req.body);
  res.json(car);
});

// Delete car
app.delete("/cars/:id", async (req, res) => {
  const car = await Car.findByPk(req.params.id);
  if (!car) return res.status(404).json({ error: "Car not found" });
  await car.destroy();
  res.json({ message: "Car deleted" });
});

// ----- Buyer Routes -----
app.post("/buyers", async (req, res) => {
  try {
    const buyer = await Buyer.create(req.body);
    res.status(201).json(buyer);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/buyers", async (req, res) => {
  const buyers = await Buyer.findAll();
  res.json(buyers);
});

// ----- Transaction Routes -----
app.post("/transactions", async (req, res) => {
  try {
    const { car_id, buyer_id, sale_price } = req.body;
    const car = await Car.findByPk(car_id);
    const buyer = await Buyer.findByPk(buyer_id);

    if (!car || !buyer) {
      return res.status(404).json({ error: "Car or Buyer not found" });
    }

    if (car.status === "sold") {
      return res.status(400).json({ error: "Car already sold" });
    }

    const transaction = await Transaction.create({
      carId: car.id,
      buyerId: buyer.id,
      sale_price,
    });

    await car.update({ status: "sold", buyer_id: buyer.id });
    await buyer.update({ date_of_purchase: new Date() });

    res.status(201).json(transaction);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/transactions", async (req, res) => {
  const transactions = await Transaction.findAll({ include: [Car, Buyer] });
  res.json(transactions);
});

// ------------------------------------
// Start Server
// ------------------------------------
(async () => {
  await sequelize.sync();
  app.listen(5000, () => console.log("🚀 Server running at http://localhost:5000"));
})();
