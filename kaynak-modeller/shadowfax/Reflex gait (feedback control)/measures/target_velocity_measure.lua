-- SCONE script for a target velocity measure
function init( model )
	termination_height = scone.termination_height or 0.8
	target_velocity = scone.target_velocity
	velocity_weight = scone.velocity_weight or 100
	fall_weight = scone.fall_weight or 10
end

function update( model )
	-- stop simulation if model com is too low
	if model:com_pos().y < termination_height then
		return true -- terminate the simulation
	else
		return false -- keep simulating
	end
end

function result( model )
	-- find closest and furthest body
	local min_dist = 1e9
	local max_dist = 0
	for i = 2, model:body_count() do
		local dist = model:body( i ):com_pos().x
		if math.abs( dist ) < math.abs( min_dist ) then
			min_dist = dist
		end
		if math.abs( dist ) > math.abs( max_dist ) then
			max_dist = dist
		end
	end

	-- compute fitness based on target velocity and stability
	local vel = min_dist / model:max_duration()
	local vel_pen = 1 - math.min( 1, vel / target_velocity )
	local fall_pen = 1 - ( model:time() / model:max_duration() )
	if vel_pen > 0 then
		-- use velocity criterium, ignore stability criterium
		fitness = velocity_weight * vel_pen + fall_weight
	else
		-- veloctiy criterum is met, use stability criterium
		fitness = fall_weight * fall_pen
	end

	return fitness
end

function store_data( frame )
	-- store some values for analysis
	-- frame:set_value( "fitness", fitness )
end
