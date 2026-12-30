const express = require("express");
const Menu = require("../controllers/menu.controller");

const router = express.Router();

router.patch("/:id", Menu.editMenuItem);

router.patch("/:id/availability", Menu.changeAvailability);

module.exports = router;